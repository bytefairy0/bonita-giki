"""
Digital exit assistance: exit requests, guardian confirmations, QR gate passes
and the movement (exit/return) log.

Pass lifecycle (decision D6): ACTIVE -> EXITED -> RETURNED, or EXPIRED/REVOKED.
Each pass allows exactly one exit and one return; the database refuses a second
movement of the same direction for a pass.
"""

from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from accounts.models import GateSecurityProfile, Guardian, StudentProfile, WardenProfile
from core.models import TimeStampedModel


class ExitStatus(models.TextChoices):
    PENDING_GUARDIAN = "PENDING_GUARDIAN", "Waiting for guardian"
    PENDING_WARDEN = "PENDING_WARDEN", "Waiting for warden"
    APPROVED = "APPROVED", "Approved"
    REJECTED = "REJECTED", "Rejected"
    CANCELLED = "CANCELLED", "Cancelled"
    COMPLETED = "COMPLETED", "Completed"


class ConfirmationStatus(models.TextChoices):
    PENDING = "PENDING", "Pending"
    CONFIRMED = "CONFIRMED", "Confirmed"
    DECLINED = "DECLINED", "Declined"
    EXPIRED = "EXPIRED", "Expired"


class PassStatus(models.TextChoices):
    ACTIVE = "ACTIVE", "Active"
    EXITED = "EXITED", "Student is out"
    RETURNED = "RETURNED", "Returned"
    EXPIRED = "EXPIRED", "Expired"
    REVOKED = "REVOKED", "Revoked"


class MovementDirection(models.TextChoices):
    EXIT = "EXIT", "Exit"
    RETURN = "RETURN", "Return"


class MovementMethod(models.TextChoices):
    SCAN = "SCAN", "QR scan"
    MANUAL = "MANUAL", "Manual code entry"


class ExitRequest(TimeStampedModel):
    Status = ExitStatus

    student = models.ForeignKey(
        StudentProfile, on_delete=models.PROTECT, related_name="exit_requests"
    )
    reason = models.CharField(max_length=255)
    destination = models.CharField(max_length=100)
    departure_time = models.DateTimeField()
    expected_return_time = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING_WARDEN)
    requires_guardian_confirmation = models.BooleanField(default=False)
    reviewed_by = models.ForeignKey(
        WardenProfile,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="reviewed_exit_requests",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    warden_remarks = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["student", "-created_at"], name="exits_request_student_recent"),
            models.Index(fields=["status", "created_at"], name="exits_request_status_queue"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ExitStatus.values), name="exits_request_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(expected_return_time__gt=F("departure_time")),
                name="exits_request_return_after_departure",
            ),
            # Approved/rejected requests always record who decided and when.
            models.CheckConstraint(
                condition=~Q(status__in=["APPROVED", "REJECTED"])
                | (Q(reviewed_by__isnull=False) & Q(reviewed_at__isnull=False)),
                name="exits_request_decision_recorded",
            ),
        ]

    def __str__(self):
        return f"Exit request #{self.pk} · {self.student} → {self.destination} ({self.status})"


class GuardianConfirmation(TimeStampedModel):
    """A one-time link sent to a guardian. Only a hash of the link token is stored."""

    Status = ConfirmationStatus

    exit_request = models.ForeignKey(
        ExitRequest, on_delete=models.CASCADE, related_name="guardian_confirmations"
    )
    guardian = models.ForeignKey(Guardian, on_delete=models.PROTECT, related_name="confirmations")
    token_hash = models.CharField(
        max_length=64, unique=True, help_text="SHA-256 of the link token."
    )
    expires_at = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    responded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=ConfirmationStatus.values),
                name="exits_confirmation_status_valid",
            ),
            models.CheckConstraint(
                condition=Q(expires_at__gt=F("created_at")),
                name="exits_confirmation_expires_after_creation",
            ),
            models.CheckConstraint(
                condition=~Q(status__in=["CONFIRMED", "DECLINED"]) | Q(responded_at__isnull=False),
                name="exits_confirmation_response_has_time",
            ),
            # At most one open link per request at a time.
            models.UniqueConstraint(
                fields=["exit_request"],
                condition=Q(status="PENDING"),
                name="exits_confirmation_one_pending",
            ),
        ]

    def __str__(self):
        return f"Guardian confirmation for request #{self.exit_request_id} ({self.status})"

    @property
    def current_status(self) -> str:
        """Status with link expiry applied, even if not yet saved to the database."""
        if self.status == ConfirmationStatus.PENDING and self.expires_at <= timezone.now():
            return ConfirmationStatus.EXPIRED
        return self.status


class GatePass(TimeStampedModel):
    """
    QR gate pass for an approved exit request.

    The QR code carries `token` plus an HMAC signature (see exits/tokens.py),
    never student details. `short_code` is the manual-entry fallback.
    """

    Status = PassStatus

    exit_request = models.OneToOneField(
        ExitRequest, on_delete=models.PROTECT, related_name="gate_pass"
    )
    token = models.CharField(max_length=64, unique=True, editable=False)
    short_code = models.CharField(max_length=7, unique=True, editable=False)
    valid_from = models.DateTimeField()
    valid_until = models.DateTimeField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["status", "valid_until"], name="exits_pass_status_validity")
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(status__in=PassStatus.values), name="exits_pass_status_valid"
            ),
            models.CheckConstraint(
                condition=Q(valid_until__gt=F("valid_from")), name="exits_pass_window_valid"
            ),
        ]

    def __str__(self):
        return f"Gate pass {self.short_code} ({self.status})"

    @property
    def current_status(self) -> str:
        """An unused pass whose window has closed is EXPIRED, even before it is saved so."""
        if self.status == PassStatus.ACTIVE and self.valid_until <= timezone.now():
            return PassStatus.EXPIRED
        return self.status


class MovementLog(models.Model):
    """One row per gate event. A pass can have at most one EXIT and one RETURN."""

    Direction = MovementDirection

    Method = MovementMethod

    gate_pass = models.ForeignKey(GatePass, on_delete=models.PROTECT, related_name="movements")
    direction = models.CharField(max_length=10, choices=Direction.choices)
    method = models.CharField(max_length=10, choices=Method.choices)
    recorded_by = models.ForeignKey(
        GateSecurityProfile, on_delete=models.PROTECT, related_name="movements"
    )
    recorded_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ["-recorded_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["gate_pass", "direction"], name="exits_movement_once_per_direction"
            ),
            models.CheckConstraint(
                condition=Q(direction__in=MovementDirection.values),
                name="exits_movement_direction_valid",
            ),
            models.CheckConstraint(
                condition=Q(method__in=MovementMethod.values), name="exits_movement_method_valid"
            ),
        ]

    def __str__(self):
        when = f"{self.recorded_at:%Y-%m-%d %H:%M}"
        return f"{self.get_direction_display()} · pass {self.gate_pass.short_code} at {when}"
