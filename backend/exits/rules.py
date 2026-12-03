"""
Business rules for exit requests that depend on configuration (decision D4).

Settings live in `settings.EXITS`; see config/settings/base.py.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from django.conf import settings
from django.utils import timezone

from accounts.models import Hostel


def exit_settings() -> dict:
    return settings.EXITS


@dataclass(frozen=True)
class GuardianRuleResult:
    required: bool
    reasons: tuple[str, ...]


def guardian_rule(
    departure: datetime, expected_return: datetime, hostel: Hostel
) -> GuardianRuleResult:
    """
    Decide whether a trip needs guardian confirmation. Times are compared in the
    campus time zone, so "overnight" and "after curfew" mean what students expect.
    """
    cfg = exit_settings()
    leave = timezone.localtime(departure)
    back = timezone.localtime(expected_return)
    reasons: list[str] = []

    overnight = back.date() > leave.date()
    if cfg["GUARDIAN_IF_OVERNIGHT"] and overnight:
        reasons.append("Overnight stay")
    if cfg["GUARDIAN_IF_AFTER_CURFEW"] and not overnight and back.time() > hostel.curfew_time:
        reasons.append("Returns after curfew")
    max_hours = cfg["GUARDIAN_IF_LONGER_THAN_HOURS"]
    if max_hours and expected_return - departure > timedelta(hours=max_hours):
        reasons.append(f"Longer than {max_hours} hours")

    return GuardianRuleResult(required=bool(reasons), reasons=tuple(reasons))


def pass_window(departure: datetime, expected_return: datetime) -> tuple[datetime, datetime]:
    """(valid_from, valid_until) for the gate pass of an approved request."""
    opens = departure - timedelta(minutes=exit_settings()["PASS_OPENS_MINUTES_BEFORE"])
    return opens, expected_return
