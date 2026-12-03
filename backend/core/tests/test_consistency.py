"""Phase 8: the workflows leave the database consistent, and the checker notices when it isn't."""

import pytest
from django.core.management import CommandError, call_command
from django.utils import timezone

from conftest import local_time
from core.consistency import all_problems
from core.exceptions import Conflict
from exits import services as exits
from exits.models import ExitRequest, GatePass, MovementLog
from healthcare import services as health

pytestmark = pytest.mark.django_db


def test_full_workflows_leave_the_database_consistent(
    make_student, make_warden, make_gate, make_doctor, full_schedule, settings
):
    # The short trips below start "now"; late in the evening they would end after
    # curfew and need a guardian. Switch off the clock-dependent conditions so this
    # test behaves the same at any hour. The 8-hour rule still applies, so trip 4
    # (18 h) needs a guardian. The rule itself is tested in exits/tests/test_rules.py.
    settings.EXITS = {
        **settings.EXITS,
        "GUARDIAN_IF_OVERNIGHT": False,
        "GUARDIAN_IF_AFTER_CURFEW": False,
    }
    warden = make_warden()
    guard = make_gate()
    doctor = full_schedule(make_doctor())
    students = [make_student(hostel=warden.hostel) for _ in range(5)]
    now = timezone.now()

    def submit(student, start_offset_min, hours=3):
        departure = now + timezone.timedelta(minutes=start_offset_min)
        return exits.submit_exit_request(
            student,
            {
                "reason": "Errand",
                "destination": "Topi",
                "departure_time": departure,
                "expected_return_time": departure + timezone.timedelta(hours=hours),
            },
        )

    # 1. Approved, out and back.
    done = submit(students[0], 5)
    exits.decide_exit_request(done.pk, warden, approve=True, remarks="", override_guardian=False)
    code = GatePass.objects.get(exit_request=done).short_code
    exits.record_movement(code, "EXIT", "SCAN", guard)
    exits.record_movement(code, "RETURN", "MANUAL", guard)
    # 2. Approved and currently out (duplicate scans refused along the way).
    out = submit(students[1], 5)
    exits.decide_exit_request(out.pk, warden, approve=True, remarks="", override_guardian=False)
    out_code = GatePass.objects.get(exit_request=out).short_code
    exits.record_movement(out_code, "EXIT", "SCAN", guard)
    with pytest.raises(Conflict):
        exits.record_movement(out_code, "EXIT", "SCAN", guard)
    # 3. Approved then cancelled before leaving.
    cancelled = submit(students[2], 60)
    exits.decide_exit_request(
        cancelled.pk, warden, approve=True, remarks="", override_guardian=False
    )
    exits.cancel_exit_request(cancelled.pk, students[2])
    # 4. Guardian needed, overridden by the warden.
    overnight = exits.submit_exit_request(
        students[3],
        {
            "reason": "Home",
            "destination": "Isb",
            "departure_time": local_time(1, 18),
            "expected_return_time": local_time(2, 12),
        },
    )
    assert overnight.requires_guardian_confirmation  # so the override below is real
    exits.decide_exit_request(
        overnight.pk, warden, approve=True, remarks="Phoned mum", override_guardian=True
    )
    # 5. Rejected.
    rejected = submit(students[4], 60)
    exits.decide_exit_request(
        rejected.pk, warden, approve=False, remarks="Exams", override_guardian=False
    )
    # Healthcare: after-curfew request answered, and one cancelled.
    night = health.submit_appointment(
        students[0], {"doctor": doctor, "reason": "Fever", "preferred_time": local_time(1, 23)}
    )
    health.decide_appointment(night.pk, doctor, decision="REDIRECT", response="Come in")
    other = health.submit_appointment(
        students[1], {"doctor": doctor, "reason": "Cough", "preferred_time": local_time(1, 11)}
    )
    health.cancel_appointment(other.pk, students[1])

    assert all_problems() == []
    call_command("check_consistency")  # exits 0


def test_checker_flags_planted_problems(make_gate_pass, make_exit_request, make_gate):
    # A pass marked RETURNED with no movements, and an approved request with no pass.
    make_gate_pass(status=GatePass.Status.RETURNED)
    make_exit_request(
        status=ExitRequest.Status.APPROVED,
        reviewed_by=make_gate_pass().exit_request.reviewed_by,
        reviewed_at=timezone.now(),
    )
    # A RETURN recorded for an ACTIVE pass without an exit.
    lonely = make_gate_pass()
    MovementLog.objects.create(
        gate_pass=lonely, direction="RETURN", method="SCAN", recorded_by=make_gate()
    )

    problems = all_problems()
    assert any("RETURNED needs both" in p for p in problems)
    assert any("no gate pass was issued" in p for p in problems)
    assert any("return recorded without an exit" in p for p in problems)
    with pytest.raises(CommandError):
        call_command("check_consistency")


def test_checker_flags_profile_and_alert_problems(make_user, make_appointment, make_warden):
    from accounts.models import Hostel, Role
    from healthcare.models import CurfewVisitAlert

    make_user(Role.DOCTOR, email="no-profile@example.test")
    far = make_warden(hostel=Hostel.objects.create(name="Far Hall", curfew_time="22:00"))
    CurfewVisitAlert.objects.create(appointment=make_appointment(is_after_curfew=False), warden=far)

    problems = all_problems()
    assert any("no-profile@example.test" in p for p in problems)
    assert any("not after curfew" in p for p in problems)
    assert any("another hostel" in p for p in problems)


def test_seeded_demo_data_is_consistent(settings, monkeypatch):
    settings.DEBUG = True
    monkeypatch.setenv("DEMO_USER_PASSWORD", "Demo-pass-12345")
    call_command("seed_demo", "--reset")
    assert all_problems() == []
