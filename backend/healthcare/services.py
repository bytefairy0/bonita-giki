"""
Healthcare workflow. Every state change goes through these functions, inside a
transaction with the changed row locked.

Privacy (scope O5/F9/F11): appointment reasons and doctor responses are health
data. They are never written to the audit log or to notifications, and the
warden's after-curfew alert carries no reason.
"""

from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from accounts.models import StudentProfile, WardenProfile
from audit.services import record_action
from core.exceptions import Conflict
from notifications.models import NotificationKind
from notifications.services import notify, notify_many

from .models import (
    AppointmentRequest,
    AppointmentStatus,
    AvailabilitySlot,
    CurfewVisitAlert,
    DoctorProfile,
)
from .rules import doctor_can_take, healthcare_settings, is_after_curfew

OPEN_STATUSES = (AppointmentStatus.REQUESTED, AppointmentStatus.ACCEPTED)

DECISIONS = {
    "ACCEPT": AppointmentStatus.ACCEPTED,
    "DEFER": AppointmentStatus.DEFERRED,
    "REDIRECT": AppointmentStatus.REDIRECTED,
}

_DECISION_TITLES = {
    AppointmentStatus.ACCEPTED: "Appointment accepted",
    AppointmentStatus.DEFERRED: "Appointment deferred",
    AppointmentStatus.REDIRECTED: "Please visit the MC in person",
}


def _local(moment) -> str:
    return f"{timezone.localtime(moment):%a %d %b, %H:%M}"


# ---------------------------------------------------------------------------
# D. Submission (and G. after-curfew routing)
# ---------------------------------------------------------------------------


def submit_appointment(student: StudentProfile, data: dict) -> AppointmentRequest:
    doctor: DoctorProfile = data["doctor"]
    preferred = data["preferred_time"]

    with transaction.atomic():
        StudentProfile.objects.select_for_update().get(pk=student.pk)
        doctor = DoctorProfile.objects.prefetch_related("availability_slots").get(pk=doctor.pk)

        if not doctor_can_take(doctor, preferred):
            raise Conflict(
                "This doctor is not on duty at that time. Pick a time in their schedule.",
                code="doctor_unavailable",
            )
        open_requests = AppointmentRequest.objects.filter(
            student=student, status__in=OPEN_STATUSES, preferred_time__gte=timezone.now()
        )
        if open_requests.filter(doctor=doctor, status=AppointmentStatus.REQUESTED).exists():
            raise Conflict(
                "You already have a request waiting for this doctor.", code="duplicate_request"
            )
        if open_requests.count() >= healthcare_settings()["MAX_OPEN_REQUESTS"]:
            raise Conflict(
                "You have too many open appointment requests. Cancel one first.",
                code="too_many_requests",
            )

        after_curfew = is_after_curfew(preferred, student.hostel)
        appointment = AppointmentRequest.objects.create(
            student=student,
            doctor=doctor,
            reason=data["reason"],
            preferred_time=preferred,
            is_after_curfew=after_curfew,
        )
        record_action(
            student.user,
            "appointment.requested",
            appointment,
            doctor_id=doctor.pk,
            after_curfew=after_curfew,
        )
        notify(
            doctor.user,
            NotificationKind.APPOINTMENT_STATUS,
            "New after-curfew request" if after_curfew else "New appointment request",
            f"{student.user.get_full_name()} asked for {_local(preferred)}.",
            f"/doctor/requests/{appointment.pk}",
        )
        if after_curfew:
            _alert_wardens(appointment)
    return appointment


def _alert_wardens(appointment: AppointmentRequest) -> None:
    """Tell the student's hostel wardens a visit is needed after curfew. Never why."""
    student = appointment.student
    wardens = list(
        WardenProfile.objects.filter(hostel_id=student.hostel_id)
        .select_related("user")
        .order_by("-is_on_duty", "user_id")
    )
    if not wardens:
        return
    on_duty = [w for w in wardens if w.is_on_duty] or wardens
    CurfewVisitAlert.objects.create(appointment=appointment, warden=on_duty[0])
    notify_many(
        [w.user for w in on_duty],
        NotificationKind.CURFEW_ALERT,
        "After-curfew MC visit",
        f"{student.user.get_full_name()} (room {student.room_no}) needs to visit the Medical "
        f"Center after curfew, around {_local(appointment.preferred_time)}.",
        "/warden/alerts",
    )


# ---------------------------------------------------------------------------
# F. Doctor decision
# ---------------------------------------------------------------------------


def decide_appointment(
    appointment_id: int, doctor: DoctorProfile, *, decision: str, response: str
) -> AppointmentRequest:
    with transaction.atomic():
        appointment = _lock(AppointmentRequest.objects.filter(doctor=doctor), appointment_id)
        if appointment.status != AppointmentStatus.REQUESTED:
            raise Conflict("This request has already been answered.", code="not_pending")

        appointment.status = DECISIONS[decision]
        appointment.doctor_response = response
        appointment.responded_at = timezone.now()
        appointment.save(update_fields=["status", "doctor_response", "responded_at", "updated_at"])
        record_action(doctor.user, f"appointment.{appointment.status.lower()}", appointment)
        notify(
            appointment.student.user,
            NotificationKind.APPOINTMENT_STATUS,
            _DECISION_TITLES[appointment.status],
            f"Dr {doctor.user.last_name} replied to your request.",
            f"/student/appointments/{appointment.pk}",
        )
    return appointment


# ---------------------------------------------------------------------------
# Cancellation by the student
# ---------------------------------------------------------------------------


def cancel_appointment(appointment_id: int, student: StudentProfile) -> AppointmentRequest:
    with transaction.atomic():
        appointment = _lock(AppointmentRequest.objects.filter(student=student), appointment_id)
        if appointment.status not in OPEN_STATUSES:
            raise Conflict("This request can no longer be cancelled.", code="not_cancellable")
        appointment.status = AppointmentStatus.CANCELLED
        appointment.save(update_fields=["status", "updated_at"])
        record_action(student.user, "appointment.cancelled", appointment)
        notify(
            appointment.doctor.user,
            NotificationKind.APPOINTMENT_STATUS,
            "Appointment cancelled",
            f"{student.user.get_full_name()} cancelled the request for "
            f"{_local(appointment.preferred_time)}.",
            f"/doctor/requests/{appointment.pk}",
        )
    return appointment


# ---------------------------------------------------------------------------
# C. Doctor availability
# ---------------------------------------------------------------------------


def replace_availability(doctor: DoctorProfile, slots: list[dict]) -> list[AvailabilitySlot]:
    """Replace the doctor's whole weekly schedule in one step."""
    with transaction.atomic():
        DoctorProfile.objects.select_for_update().get(pk=doctor.pk)
        doctor.availability_slots.all().delete()
        created = AvailabilitySlot.objects.bulk_create(
            AvailabilitySlot(doctor=doctor, **slot) for slot in slots
        )
        record_action(doctor.user, "doctor.availability_updated", doctor, slots=len(created))
    return sorted(created, key=lambda s: (s.day_of_week, s.start_time))


def set_available_now(doctor: DoctorProfile, available: bool) -> DoctorProfile:
    doctor.is_available_now = available
    doctor.save(update_fields=["is_available_now"])
    record_action(doctor.user, "doctor.status_changed", doctor, available_now=available)
    return doctor


# ---------------------------------------------------------------------------
# G. Warden acknowledges an after-curfew alert
# ---------------------------------------------------------------------------


def acknowledge_alert(alert_id: int, warden: WardenProfile) -> CurfewVisitAlert:
    with transaction.atomic():
        alert = (
            CurfewVisitAlert.objects.select_for_update(of=("self",))
            .filter(pk=alert_id, appointment__student__hostel_id=warden.hostel_id)
            .first()
        )
        if alert is None:
            raise NotFound("Alert not found.", code="not_found")
        if alert.acknowledged_at is None:
            alert.acknowledged_at = timezone.now()
            alert.save(update_fields=["acknowledged_at"])
            record_action(warden.user, "curfew_alert.acknowledged", alert)
    return alert


def _lock(queryset, pk) -> AppointmentRequest:
    appointment = (
        queryset.select_for_update(of=("self",))
        .select_related("student__user", "doctor__user")
        .filter(pk=pk)
        .first()
    )
    if appointment is None:
        raise NotFound("Appointment not found.", code="not_found")
    return appointment


def max_preferred_time():
    return timezone.now() + timedelta(days=healthcare_settings()["MAX_DAYS_IN_ADVANCE"])
