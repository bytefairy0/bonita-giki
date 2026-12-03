"""
In-app notifications and emergency notices.

Notifications are simulated (risk R11): they are stored and shown in the app.
Nothing is sent by SMS or real email; `channel` records how a message would be
delivered, and EMAIL_SIMULATED messages are printed by Django's console backend.
"""

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.models import TimeStampedModel


class NotificationKind(models.TextChoices):
    EXIT_STATUS = "EXIT_STATUS", "Exit request update"
    GATE_PASS = "GATE_PASS", "Gate pass update"
    APPOINTMENT_STATUS = "APPOINTMENT_STATUS", "Appointment update"
    CURFEW_ALERT = "CURFEW_ALERT", "After-curfew MC visit"
    SYSTEM = "SYSTEM", "System"


class NotificationChannel(models.TextChoices):
    IN_APP = "IN_APP", "In-app"
    EMAIL_SIMULATED = "EMAIL_SIMULATED", "Email (simulated)"


class Notification(models.Model):
    Kind = NotificationKind

    Channel = NotificationChannel

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField(max_length=30, choices=Kind.choices)
    channel = models.CharField(max_length=20, choices=Channel.choices, default=Channel.IN_APP)
    title = models.CharField(max_length=120)
    message = models.CharField(max_length=500)
    link = models.CharField(
        max_length=200, blank=True, help_text="In-app path to open, e.g. /student/exits/12"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["recipient", "read_at", "-created_at"], name="notif_recipient_inbox"
            )
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(kind__in=NotificationKind.values), name="notifications_kind_valid"
            ),
            models.CheckConstraint(
                condition=Q(channel__in=NotificationChannel.values),
                name="notifications_channel_valid",
            ),
        ]

    def __str__(self):
        return f"{self.title} → {self.recipient}"

    @property
    def is_read(self) -> bool:
        return self.read_at is not None


class EmergencyNotice(TimeStampedModel):
    """Notice shown on healthcare screens (scope F7). Admin-editable text."""

    title = models.CharField(max_length=120)
    body = models.CharField(max_length=500)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self):
        return self.title
