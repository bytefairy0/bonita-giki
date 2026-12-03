"""Configurable healthcare rules (settings.HEALTHCARE)."""

from datetime import datetime, time, timedelta

from django.conf import settings
from django.utils import timezone

from accounts.models import Hostel

from .models import DoctorProfile


def healthcare_settings() -> dict:
    return settings.HEALTHCARE


def curfew_end() -> time:
    hours, minutes = settings.HEALTHCARE["CURFEW_ENDS_AT"].split(":")
    return time(int(hours), int(minutes))


def is_after_curfew(moment: datetime, hostel: Hostel) -> bool:
    """True if the local time is at/after the hostel curfew or before curfew ends."""
    local = timezone.localtime(moment).time()
    return local >= hostel.curfew_time or local < curfew_end()


def in_weekly_schedule(doctor: DoctorProfile, moment: datetime) -> bool:
    """Whether `moment` falls inside one of the doctor's weekly slots (campus time)."""
    local = timezone.localtime(moment)
    return any(
        slot.day_of_week == local.weekday() and slot.start_time <= local.time() < slot.end_time
        for slot in doctor.availability_slots.all()
    )


def on_duty_now(doctor: DoctorProfile, now: datetime | None = None) -> bool:
    return in_weekly_schedule(doctor, now or timezone.now())


def doctor_can_take(doctor: DoctorProfile, moment: datetime, now: datetime | None = None) -> bool:
    """
    A request is accepted for a doctor when the preferred time is inside their
    weekly schedule, or the doctor is marked available now and the time is soon.
    """
    if in_weekly_schedule(doctor, moment):
        return True
    now = now or timezone.now()
    window = timedelta(hours=healthcare_settings()["AVAILABLE_NOW_WINDOW_HOURS"])
    return doctor.is_available_now and moment <= now + window
