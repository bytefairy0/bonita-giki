"""
Creating notifications. Everything is in-app or simulated (risk R11): nothing
leaves the server except console-printed emails in development.
"""

from django.conf import settings
from django.core.mail import send_mail

from .models import Notification


def notify(recipient, kind: str, title: str, message: str, link: str = "") -> Notification:
    return Notification.objects.create(
        recipient=recipient, kind=kind, title=title, message=message, link=link
    )


def notify_many(recipients, kind: str, title: str, message: str, link: str = "") -> None:
    Notification.objects.bulk_create(
        Notification(recipient=r, kind=kind, title=title, message=message, link=link)
        for r in recipients
    )


def send_simulated_email(to: str, subject: str, body: str) -> None:
    """Uses EMAIL_BACKEND, which is the console (dev) or in-memory (tests) backend."""
    send_mail(subject, body, settings.DEFAULT_FROM_EMAIL, [to], fail_silently=False)
