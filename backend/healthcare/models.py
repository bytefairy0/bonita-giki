"""
Healthcare access: MC doctors, their weekly availability, appointment requests
and after-curfew visit alerts.

Privacy rule (scope O5/F11): appointment reasons and doctor responses are
health data. CurfewVisitAlert deliberately carries no reason, so a warden can
be told a visit is needed without learning why.
"""

from django.db import models
from django.db.models import F, Q

from accounts.models import Role, RoleProfile, StudentProfile, WardenProfile
from core.models import TimeStampedModel


class DoctorProfile(RoleProfile):
    required_role = Role.DOCTOR

    specialty = models.CharField(max_length=50)
    is_available_now = models.BooleanField(
        default=False, help_text="Live availability shown in the doctor directory."
    )

    class Meta:
        ordering = ["user__last_name", "user__first_name"]


class Weekday(models.IntegerChoices):
    MONDAY = 0, "Monday"
    TUESDAY = 1, "Tuesday"
    WEDNESDAY = 2, "Wednesday"
    THURSDAY = 3, "Thursday"
    FRIDAY = 4, "Friday"
    SATURDAY = 5, "Saturday"
    SUNDAY = 6, "Sunday"


class AvailabilitySlot(models.Model):
    """A recurring weekly duty window for a doctor."""

    Weekday = Weekday

    doctor = models.ForeignKey(
        DoctorProfile, on_delete=models.CASCADE, related_name="availability_slots"
    )
    day_of_week = models.PositiveSmallIntegerField(choices=Weekday.choices)
    start_time = models.TimeField()
    end_time = models.TimeField()

    class Meta:
        ordering = ["doctor", "day_of_week", "start_time"]
        constraints = [
            models.CheckConstraint(
                condition=Q(end_time__gt=F("start_time")), name="healthcare_slot_end_after_start"
            ),
            models.CheckConstraint(
                condition=Q(day_of_week__lte=6), name="healthcare_slot_weekday_valid"
            ),
            models.UniqueConstraint(
                fields=["doctor", "day_of_week", "start_time"], name="healthcare_slot_unique_start"
            ),
        ]

    def __str__(self):
        window = f"{self.start_time:%H:%M}–{self.end_time:%H:%M}"
        return f"{self.doctor} · {self.get_day_of_week_display()} {window}"


class AppointmentStatus(models.TextChoices):
    REQUESTED = "REQUESTED", "Requested"
    ACCEPTED = "ACCEPTED", "Accepted"
    DEFERRED = "DEFERRED", "Deferred"
    REDIRECTED = "REDIRECTED", "Redirected to in-person visit"
    CANCELLED = "CANCELLED", "Cancelled"


class AppointmentRequest(TimeStampedModel):
    Status = AppointmentStatus

    student = models.ForeignKey(
        StudentProfile, on_delete=models.PROTECT, related_name="appointment_requests"
    )
    doctor = models.ForeignKey(
        DoctorProfile, on_delete=models.PROTECT, related_name="appointment_requests"
    )
    reason = models.CharField(max_length=500)
    preferred_time = models.DateTimeField()
    is_after_curfew = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUESTED)
    doctor_response = models.CharField(max_length=500, blank=True)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["doctor", "status"], name="healthcare_appt_doctor_status"),
            models.Index(fields=["student", "-created_at"], name="healthcare_appt_student_recent"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=AppointmentStatus.values),
                name="healthcare_appt_status_valid",
            ),
            # A doctor's decision always records when it was made.
            models.CheckConstraint(
                condition=Q(status__in=["REQUESTED", "CANCELLED"]) | Q(responded_at__isnull=False),
                name="healthcare_appt_decision_has_time",
            ),
        ]

    def __str__(self):
        return f"Appointment #{self.pk} · {self.student} → {self.doctor} ({self.status})"


class CurfewVisitAlert(models.Model):
    """Tells the on-duty warden that a student needs an MC visit after curfew. No reason stored."""

    appointment = models.OneToOneField(
        AppointmentRequest, on_delete=models.CASCADE, related_name="curfew_alert"
    )
    warden = models.ForeignKey(
        WardenProfile, on_delete=models.PROTECT, related_name="curfew_alerts"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    acknowledged_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["warden", "acknowledged_at"], name="healthcare_alert_warden_open")
        ]

    def __str__(self):
        return f"Curfew alert for appointment #{self.appointment_id}"

    @property
    def is_acknowledged(self) -> bool:
        return self.acknowledged_at is not None
