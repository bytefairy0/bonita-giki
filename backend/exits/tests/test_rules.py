from datetime import time

import pytest

from accounts.models import Hostel
from conftest import local_time
from exits.rules import guardian_rule, pass_window


@pytest.fixture
def hall():
    return Hostel(name="Rule Hall", curfew_time=time(22, 0))


def test_short_daytime_trip_needs_no_guardian(hall):
    result = guardian_rule(local_time(1, 10), local_time(1, 14), hall)
    assert result.required is False
    assert result.reasons == ()


def test_overnight_trip_needs_guardian(hall):
    result = guardian_rule(local_time(1, 18), local_time(2, 9), hall)
    assert result.required
    assert "Overnight stay" in result.reasons


def test_return_after_curfew_needs_guardian(hall):
    result = guardian_rule(local_time(1, 19), local_time(1, 22, 30), hall)
    assert result.reasons == ("Returns after curfew",)


def test_return_exactly_at_curfew_is_fine(hall):
    assert guardian_rule(local_time(1, 19), local_time(1, 22), hall).required is False


def test_long_daytime_trip_needs_guardian(hall):
    result = guardian_rule(local_time(1, 8), local_time(1, 17), hall)
    assert result.reasons == ("Longer than 8 hours",)


def test_rule_is_configurable(hall, settings):
    settings.EXITS = {
        **settings.EXITS,
        "GUARDIAN_IF_OVERNIGHT": False,
        "GUARDIAN_IF_LONGER_THAN_HOURS": 0,
    }
    # 18:00 -> 09:00 next day: overnight check disabled, duration check disabled.
    assert guardian_rule(local_time(1, 18), local_time(2, 9), hall).required is False


def test_pass_window_opens_early_and_closes_at_return():
    opens, closes = pass_window(local_time(1, 10), local_time(1, 14))
    assert opens == local_time(1, 9, 30)
    assert closes == local_time(1, 14)
