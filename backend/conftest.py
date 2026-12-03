"""
Shared pytest fixtures: small factories that build valid, synthetic objects.

Factories return saved objects and accept overrides, e.g.
    student = make_student(hostel=other_hostel)
"""

import itertools
from datetime import datetime, time, timedelta

import pytest
from django.core.cache import cache
from django.utils import timezone
from rest_framework.test import APIClient

from accounts.models import (
    GateSecurityProfile,
    Guardian,
    Hostel,
    Role,
    StudentProfile,
    User,
    WardenProfile,
)
from exits.models import ExitRequest, GatePass
from exits.tokens import new_pass_token, new_short_code
from healthcare.models import AppointmentRequest, DoctorProfile

_seq = itertools.count(1)
TEST_PASSWORD = "Test-pass-12345"


@pytest.fixture(autouse=True)
def _clear_cache():
    """Throttle counters live in the cache; never let them leak between tests."""
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def hostel(db):
    return Hostel.objects.create(name=f"Test Hall {next(_seq)}", curfew_time=time(22, 0))


@pytest.fixture
def make_user(db):
    def _make(role=Role.STUDENT, **extra):
        n = next(_seq)
        return User.objects.create_user(
            email=extra.pop("email", f"user{n}@example.test"),
            password=extra.pop("password", TEST_PASSWORD),
            first_name=extra.pop("first_name", f"First{n}"),
            last_name=extra.pop("last_name", "Test"),
            role=role,
            **extra,
        )

    return _make


@pytest.fixture
def make_student(make_user, hostel):
    def _make(**extra):
        n = next(_seq)
        student = StudentProfile.objects.create(
            user=extra.pop("user", None) or make_user(Role.STUDENT),
            hostel=extra.pop("hostel", hostel),
            registration_no=extra.pop("registration_no", f"{9000000 + n}"),
            room_no=extra.pop("room_no", f"T-{n}"),
        )
        Guardian.objects.create(
            student=student, name="Test Parent", relation="MOTHER", email=f"g{n}@example.test"
        )
        return student

    return _make


@pytest.fixture
def make_warden(make_user, hostel):
    def _make(**extra):
        return WardenProfile.objects.create(
            user=extra.pop("user", None) or make_user(Role.WARDEN),
            hostel=extra.pop("hostel", hostel),
            is_on_duty=extra.pop("is_on_duty", True),
        )

    return _make


@pytest.fixture
def make_gate(make_user):
    def _make(**extra):
        return GateSecurityProfile.objects.create(
            user=extra.pop("user", None) or make_user(Role.GATE_SECURITY), gate_name="Test gate"
        )

    return _make


@pytest.fixture
def make_doctor(make_user):
    def _make(**extra):
        return DoctorProfile.objects.create(
            user=extra.pop("user", None) or make_user(Role.DOCTOR),
            specialty=extra.pop("specialty", "General physician"),
            is_available_now=extra.pop("is_available_now", True),
        )

    return _make


@pytest.fixture
def make_exit_request(make_student):
    def _make(**extra):
        departure = extra.pop("departure_time", timezone.now() + timedelta(hours=2))
        return ExitRequest.objects.create(
            student=extra.pop("student", None) or make_student(),
            reason=extra.pop("reason", "Groceries"),
            destination=extra.pop("destination", "Topi bazaar"),
            departure_time=departure,
            expected_return_time=extra.pop("expected_return_time", departure + timedelta(hours=4)),
            **extra,
        )

    return _make


@pytest.fixture
def make_gate_pass(make_exit_request, make_warden):
    def _make(**extra):
        request = extra.pop("exit_request", None) or make_exit_request(
            status=ExitRequest.Status.APPROVED,
            reviewed_by=make_warden(),
            reviewed_at=timezone.now(),
        )
        start = extra.pop("valid_from", timezone.now())
        return GatePass.objects.create(
            exit_request=request,
            token=extra.pop("token", new_pass_token()),
            short_code=extra.pop("short_code", new_short_code()),
            valid_from=start,
            valid_until=extra.pop("valid_until", start + timedelta(hours=6)),
            **extra,
        )

    return _make


@pytest.fixture
def make_appointment(make_student, make_doctor):
    def _make(**extra):
        return AppointmentRequest.objects.create(
            student=extra.pop("student", None) or make_student(),
            doctor=extra.pop("doctor", None) or make_doctor(),
            reason=extra.pop("reason", "Persistent cough"),
            preferred_time=extra.pop("preferred_time", timezone.now() + timedelta(hours=3)),
            **extra,
        )

    return _make


@pytest.fixture
def login(api_client):
    """Return a client signed in as the given user (session auth, like the SPA)."""

    def _login(user):
        client = APIClient()
        client.force_login(user)
        return client

    return _login


def local_time(days: int, hour: int, minute: int = 0):
    """An aware datetime `days` from today at hour:minute in the campus time zone."""
    day = timezone.localdate() + timedelta(days=days)
    return timezone.make_aware(datetime.combine(day, time(hour, minute)))


@pytest.fixture
def full_schedule():
    """Give a doctor a slot covering (almost) every hour of every day."""
    from healthcare.models import AvailabilitySlot

    def _give(doctor):
        for day in range(7):
            AvailabilitySlot.objects.create(
                doctor=doctor, day_of_week=day, start_time=time(0, 0), end_time=time(23, 59)
            )
        return doctor

    return _give
