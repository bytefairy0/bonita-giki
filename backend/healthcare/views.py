"""
Healthcare API. Contracts: docs/api/README.md ("Healthcare contracts").

Access to appointments (health data) is limited to the student who asked and
the doctor addressed. Wardens, gate staff and admins get 403 on every
appointment endpoint; wardens see only reason-free after-curfew alerts.
"""

from django.db.models import Prefetch
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import Role
from core.permissions import IsDoctor, IsWarden, role_required

from . import services
from .models import (
    AppointmentRequest,
    AppointmentStatus,
    AvailabilitySlot,
    CurfewVisitAlert,
    DoctorProfile,
)
from .serializers import (
    AppointmentDecisionSerializer,
    AppointmentRequestSerializer,
    AvailabilityInputSerializer,
    AvailabilitySlotSerializer,
    CurfewVisitAlertSerializer,
    DoctorDirectorySerializer,
)


def _doctor_queryset():
    return (
        DoctorProfile.objects.filter(user__is_active=True)
        .select_related("user")
        .prefetch_related(
            Prefetch(
                "availability_slots",
                queryset=AvailabilitySlot.objects.order_by("day_of_week", "start_time"),
            )
        )
    )


class DoctorDirectoryViewSet(viewsets.ReadOnlyModelViewSet):
    """A. directory and B. profiles. Not health data: any signed-in user may read it."""

    serializer_class = DoctorDirectorySerializer
    pagination_class = None  # a short list (the MC has a handful of doctors)

    def get_queryset(self):
        queryset = _doctor_queryset()
        if self.request.query_params.get("available") == "true":
            queryset = queryset.filter(is_available_now=True)
        specialty = self.request.query_params.get("specialty", "").strip()
        if specialty:
            queryset = queryset.filter(specialty__iexact=specialty)
        return queryset


class _OwnDoctorMixin:
    permission_classes = [IsDoctor]

    @staticmethod
    def _doctor(request) -> DoctorProfile:
        doctor = _doctor_queryset().filter(user=request.user).first()
        if doctor is None:
            raise NotFound("Your doctor profile has not been set up.", code="no_profile")
        return doctor


class AvailableNowSerializer(serializers.Serializer):
    is_available_now = serializers.BooleanField()


class MyDoctorProfileView(_OwnDoctorMixin, APIView):
    """C. The signed-in doctor's own entry; PATCH toggles "available now"."""

    def get(self, request):
        return Response(DoctorDirectorySerializer(self._doctor(request)).data)

    def patch(self, request):
        data = AvailableNowSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        doctor = services.set_available_now(
            self._doctor(request), data.validated_data["is_available_now"]
        )
        return Response(DoctorDirectorySerializer(_doctor_queryset().get(pk=doctor.pk)).data)


class MyAvailabilityView(_OwnDoctorMixin, APIView):
    """C. Replace the signed-in doctor's weekly schedule."""

    def put(self, request):
        data = AvailabilityInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        slots = services.replace_availability(self._doctor(request), data.validated_data["slots"])
        return Response(AvailabilitySlotSerializer(slots, many=True).data)


class AppointmentViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """
    D–F. STUDENT: own requests (list, detail, create, cancel).
    DOCTOR: requests addressed to them (list, detail, decision).
    """

    serializer_class = AppointmentRequestSerializer
    permission_classes = [role_required(Role.STUDENT, Role.DOCTOR)]

    def get_throttles(self):
        # Limit how fast one student can create requests (each one alerts staff).
        if self.action == "create":
            self.throttle_scope = "appointments"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        user = self.request.user
        queryset = AppointmentRequest.objects.select_related(
            "student__user", "student__hostel", "doctor__user"
        )
        if user.role == Role.STUDENT:
            queryset = queryset.filter(student__user=user)
        elif user.role == Role.DOCTOR:
            queryset = queryset.filter(doctor__user=user)
        else:
            return queryset.none()

        if self.action == "list":
            params = self.request.query_params
            statuses = [
                s for s in params.get("status", "").split(",") if s in AppointmentStatus.values
            ]
            if statuses:
                queryset = queryset.filter(status__in=statuses)
            if params.get("after_curfew") == "true":
                queryset = queryset.filter(is_after_curfew=True)
            # The doctor's inbox reads soonest-first; students see newest first.
            if user.role == Role.DOCTOR and statuses == [AppointmentStatus.REQUESTED]:
                queryset = queryset.order_by("preferred_time")
        return queryset

    def _student(self):
        if self.request.user.role != Role.STUDENT:
            raise PermissionDenied("Only students can do this.")
        return self.request.user.studentprofile

    def _doctor(self):
        if self.request.user.role != Role.DOCTOR:
            raise PermissionDenied("Only the doctor can answer a request.")
        return self.request.user.doctorprofile

    def create(self, request, *args, **kwargs):
        student = self._student()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        appointment = services.submit_appointment(student, serializer.validated_data)
        return Response(self._read(appointment.pk), status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def decision(self, request, pk=None):
        doctor = self._doctor()
        data = AppointmentDecisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.decide_appointment(
            _int_pk(pk),
            doctor,
            decision=data.validated_data["decision"],
            response=data.validated_data["response"],
        )
        return Response(self._read(pk))

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        services.cancel_appointment(_int_pk(pk), self._student())
        return Response(self._read(pk))

    def _read(self, pk):
        return self.get_serializer(self.get_queryset().get(pk=pk)).data


def _int_pk(pk) -> int:
    try:
        return int(pk)
    except (TypeError, ValueError):
        raise NotFound("Appointment not found.", code="not_found") from None


class CurfewAlertListView(ListAPIView):
    """G. After-curfew visit alerts for the warden's hostel. No reasons, ever."""

    permission_classes = [IsWarden]
    serializer_class = CurfewVisitAlertSerializer

    def get_queryset(self):
        queryset = CurfewVisitAlert.objects.filter(
            appointment__student__hostel__wardens__user=self.request.user
        ).select_related("appointment__student__user")
        if self.request.query_params.get("open") == "true":
            queryset = queryset.filter(acknowledged_at__isnull=True)
        return queryset


class CurfewAlertAcknowledgeView(APIView):
    permission_classes = [IsWarden]

    def post(self, request, pk):
        alert = services.acknowledge_alert(pk, request.user.wardenprofile)
        alert = CurfewVisitAlert.objects.select_related("appointment__student__user").get(
            pk=alert.pk
        )
        return Response(CurfewVisitAlertSerializer(alert).data)
