"""
Exit assistance API. Contracts: docs/api/README.md ("Exit assistance contracts").

Views check the caller's role and scope the rows they can see; the workflow
rules and locking live in exits/services.py.
"""

from datetime import timedelta

from django.db.models import Prefetch, Q
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from accounts.models import Role
from audit.services import record_action
from core.exceptions import Conflict
from core.permissions import IsGateSecurity, role_required

from . import services
from .models import ExitRequest, ExitStatus, GuardianConfirmation, MovementLog, PassStatus
from .serializers import (
    ExitDecisionSerializer,
    ExitRequestSerializer,
    GateCodeSerializer,
    GatePassSerializer,
    GuardianResponseSerializer,
    MovementInputSerializer,
    MovementLogSerializer,
)


class ExitRequestViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    viewsets.GenericViewSet,
):
    """
    STUDENT: their own requests (list, detail, create, cancel, gate pass).
    WARDEN: requests from students of their own hostel (list, detail, decision).
    Anyone else gets 403; rows outside the caller's scope are 404.
    """

    serializer_class = ExitRequestSerializer
    permission_classes = [role_required(Role.STUDENT, Role.WARDEN)]

    def get_queryset(self):
        user = self.request.user
        queryset = ExitRequest.objects.select_related(
            "student__user", "student__hostel", "reviewed_by__user", "gate_pass"
        ).prefetch_related(
            Prefetch(
                "guardian_confirmations",
                queryset=GuardianConfirmation.objects.select_related("guardian").order_by(
                    "-created_at"
                ),
            ),
            "gate_pass__movements",
        )
        if user.role == Role.STUDENT:
            queryset = queryset.filter(student__user=user)
        elif user.role == Role.WARDEN:
            queryset = queryset.filter(student__hostel__wardens__user=user)
        else:
            return queryset.none()

        if self.action == "list":
            queryset = self._apply_filters(queryset)
        return queryset

    def _apply_filters(self, queryset):
        params = self.request.query_params
        statuses = [s for s in params.get("status", "").split(",") if s in ExitStatus.values]
        if statuses:
            queryset = queryset.filter(status__in=statuses)
        if params.get("out") == "true":
            queryset = queryset.filter(gate_pass__status=PassStatus.EXITED)
        search = params.get("q", "").strip()
        if search and self.request.user.role == Role.WARDEN:
            queryset = queryset.filter(
                Q(student__user__first_name__icontains=search)
                | Q(student__user__last_name__icontains=search)
                | Q(student__registration_no__startswith=search)
                | Q(destination__icontains=search)
            )
        # Pending queues read oldest first (first come, first served).
        if statuses and set(statuses) <= set(services.PENDING_STATUSES):
            queryset = queryset.order_by("created_at")
        return queryset

    def _student_profile(self):
        if self.request.user.role != Role.STUDENT:
            raise PermissionDenied("Only students can do this.")
        return self.request.user.studentprofile

    def _warden_profile(self):
        if self.request.user.role != Role.WARDEN:
            raise PermissionDenied("Only wardens can decide exit requests.")
        return self.request.user.wardenprofile

    def create(self, request, *args, **kwargs):
        student = self._student_profile()
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        exit_request = services.submit_exit_request(student, serializer.validated_data)
        return Response(self._read(exit_request.pk), status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def decision(self, request, pk=None):
        warden = self._warden_profile()
        data = ExitDecisionSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        services.decide_exit_request(
            _int_pk(pk),
            warden,
            approve=data.validated_data["decision"] == "APPROVE",
            remarks=data.validated_data["remarks"],
            override_guardian=data.validated_data["override_guardian"],
        )
        return Response(self._read(pk))

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        student = self._student_profile()
        services.cancel_exit_request(_int_pk(pk), student)
        return Response(self._read(pk))

    @action(detail=True, methods=["get"], url_path="gate-pass")
    def gate_pass(self, request, pk=None):
        """The QR pass itself: only the student who owns the request may see it."""
        self._student_profile()
        exit_request = self.get_object()
        gate_pass = getattr(exit_request, "gate_pass", None)
        if gate_pass is None:
            raise NotFound("This request has no gate pass.", code="no_gate_pass")
        return Response(GatePassSerializer(gate_pass).data)

    def _read(self, pk):
        return self.get_serializer(self.get_queryset().get(pk=pk)).data


def _int_pk(pk) -> int:
    try:
        return int(pk)
    except (TypeError, ValueError):
        raise NotFound("Exit request not found.", code="not_found") from None


# ---------------------------------------------------------------------------
# Guardian confirmation (public: the unguessable link token is the credential)
# ---------------------------------------------------------------------------


@method_decorator(csrf_protect, name="post")
class GuardianConfirmationView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "guardian_link"

    def get(self, request, token):
        confirmation = services.find_confirmation(token)
        exit_request = confirmation.exit_request
        status_now = confirmation.current_status
        return Response(
            {
                # Only what a guardian needs to decide; the reason stays private.
                "student_first_name": exit_request.student.user.first_name,
                "hostel": exit_request.student.hostel.name,
                "destination": exit_request.destination,
                "departure_time": exit_request.departure_time,
                "expected_return_time": exit_request.expected_return_time,
                "status": status_now,
                "expires_at": confirmation.expires_at,
                "can_respond": status_now == "PENDING"
                and exit_request.status == ExitStatus.PENDING_GUARDIAN,
            }
        )

    def post(self, request, token):
        data = GuardianResponseSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        confirmation = services.respond_to_confirmation(
            token, confirm=data.validated_data["decision"] == "CONFIRM"
        )
        return Response({"status": confirmation.status})


# ---------------------------------------------------------------------------
# Gate security
# ---------------------------------------------------------------------------


class GateThrottleMixin:
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "gate"


class GatePassVerifyView(GateThrottleMixin, APIView):
    """Look up a scanned or typed code. Read-only: nothing is recorded here."""

    permission_classes = [IsGateSecurity]

    def post(self, request):
        data = GateCodeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        try:
            gate_pass = services.find_gate_pass(data.validated_data["code"])
        except (NotFound, Conflict) as exc:
            # Audit failed lookups (possible forged or guessed codes), then re-raise.
            record_action(
                request.user,
                "gate_pass.lookup_failed",
                request.user.gatesecurityprofile,
                code=exc.get_codes(),
            )
            raise

        check = services.check_gate_pass(gate_pass)
        exit_request = gate_pass.exit_request
        student = exit_request.student
        times = {m.direction: m.recorded_at for m in gate_pass.movements.all()}
        status_now = gate_pass.current_status
        return Response(
            {
                "short_code": gate_pass.short_code,
                "status": status_now,
                "status_label": PassStatus(status_now).label,
                "valid_from": gate_pass.valid_from,
                "valid_until": gate_pass.valid_until,
                # Identity and trip only: gate staff never see the reason (privacy rule).
                "student": {
                    "full_name": student.user.get_full_name(),
                    "registration_no": student.registration_no,
                    "hostel": student.hostel.name,
                },
                "destination": exit_request.destination,
                "departure_time": exit_request.departure_time,
                "expected_return_time": exit_request.expected_return_time,
                "exited_at": times.get("EXIT"),
                "returned_at": times.get("RETURN"),
                "is_overdue": status_now == PassStatus.EXITED
                and exit_request.expected_return_time < timezone.now(),
                "allowed_action": check.allowed_action,
                "blocked": {"code": check.block_code, "message": check.block_message}
                if check.block_code
                else None,
            }
        )


class GatePassMovementView(GateThrottleMixin, APIView):
    permission_classes = [IsGateSecurity]
    direction: str = ""

    def post(self, request, short_code):
        data = MovementInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        movement = services.record_movement(
            short_code,
            self.direction,
            data.validated_data["method"],
            request.user.gatesecurityprofile,
        )
        body = MovementLogSerializer(movement).data
        body["is_late"] = movement.is_late
        return Response(body, status=status.HTTP_201_CREATED)


class MovementListView(ListAPIView):
    """Gate events from the last 24 hours, newest first."""

    permission_classes = [IsGateSecurity]
    serializer_class = MovementLogSerializer

    def get_queryset(self):
        return MovementLog.objects.filter(
            recorded_at__gte=timezone.now() - timedelta(hours=24)
        ).select_related("gate_pass__exit_request__student__user")
