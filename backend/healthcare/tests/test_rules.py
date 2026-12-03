from datetime import time, timedelta

import pytest
from django.utils import timezone

from accounts.models import Hostel
from conftest import local_time
from healthcare.models import AvailabilitySlot
from healthcare.rules import doctor_can_take, in_weekly_schedule, is_after_curfew

pytestmark = pytest.mark.django_db


@pytest.fixture
def hall():
    return Hostel(name="Rule Hall", curfew_time=time(22, 0))


@pytest.mark.parametrize(
    ("hour", "minute", "expected"),
    [
        (21, 59, False),
        (22, 0, True),
        (23, 30, True),
        (2, 0, True),
        (5, 59, True),
        (6, 0, False),
        (12, 0, False),
    ],
)
def test_after_curfew_window(hall, hour, minute, expected):
    assert is_after_curfew(local_time(1, hour, minute), hall) is expected


def test_weekly_schedule_matches_day_and_time(make_doctor):
    doctor = make_doctor(is_available_now=False)
    tomorrow = local_time(1, 10)
    AvailabilitySlot.objects.create(
        doctor=doctor, day_of_week=tomorrow.weekday(), start_time=time(9), end_time=time(13)
    )
    assert in_weekly_schedule(doctor, tomorrow)
    assert not in_weekly_schedule(doctor, local_time(1, 13))  # end is exclusive
    assert not in_weekly_schedule(doctor, local_time(2, 10))  # other weekday
    assert doctor_can_take(doctor, tomorrow)


def test_available_now_covers_the_next_few_hours_only(make_doctor):
    doctor = make_doctor(is_available_now=True)
    now = timezone.now()
    assert doctor_can_take(doctor, now + timedelta(hours=2), now=now)
    assert not doctor_can_take(doctor, now + timedelta(hours=5), now=now)
    doctor.is_available_now = False
    assert not doctor_can_take(doctor, now + timedelta(hours=1), now=now)
