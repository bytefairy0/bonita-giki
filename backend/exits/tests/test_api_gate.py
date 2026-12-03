"""Phase 5F–H: QR verification, exit/return recording, concurrency and audit."""

import threading
from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone

from accounts.models import Role
from audit.models import AuditLog
from core.exceptions import Conflict
from exits import services
from exits.models import ExitRequest, GatePass, MovementLog
from exits.tokens import build_qr_payload

pytestmark = pytest.mark.django_db

VERIFY = "/api/gate-passes/verify/"


@pytest.fixture
def guard(make_gate):
    return make_gate()


@pytest.fixture
def gate_client(login, guard):
    return login(guard.user)


@pytest.fixture
def active_pass(make_gate_pass):
    return make_gate_pass(valid_from=timezone.now() - timedelta(minutes=10))


def scan(client, gate_pass, direction, method="SCAN"):
    return client.post(
        f"/api/gate-passes/{gate_pass.short_code}/{direction}/", {"method": method}, format="json"
    )


# --- F. verification -------------------------------------------------------


def test_verify_by_qr_payload_shows_identity_not_reason(gate_client, active_pass):
    response = gate_client.post(
        VERIFY, {"code": build_qr_payload(active_pass.token)}, format="json"
    )
    assert response.status_code == 200
    body = response.data
    student = active_pass.exit_request.student
    assert body["student"]["registration_no"] == student.registration_no
    assert body["allowed_action"] == "EXIT"
    assert body["blocked"] is None
    assert active_pass.exit_request.reason not in str(body)


@pytest.mark.parametrize("transform", [str.lower, lambda c: c.replace("-", ""), lambda c: f" {c} "])
def test_verify_by_short_code_is_forgiving(gate_client, active_pass, transform):
    response = gate_client.post(VERIFY, {"code": transform(active_pass.short_code)}, format="json")
    assert response.status_code == 200
    assert response.data["short_code"] == active_pass.short_code


def test_verify_does_not_record_anything(gate_client, active_pass):
    gate_client.post(VERIFY, {"code": active_pass.short_code}, format="json")
    assert MovementLog.objects.count() == 0
    active_pass.refresh_from_db()
    assert active_pass.status == GatePass.Status.ACTIVE


def test_altered_qr_is_rejected_and_audited(gate_client, active_pass):
    payload = build_qr_payload(active_pass.token)
    tampered = "A" + payload[1:] if payload[0] != "A" else "B" + payload[1:]
    response = gate_client.post(VERIFY, {"code": tampered}, format="json")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "invalid_pass"
    assert AuditLog.objects.filter(action="gate_pass.lookup_failed").exists()


def test_unknown_code_is_404(gate_client, active_pass):
    response = gate_client.post(VERIFY, {"code": "ZZZ-999"}, format="json")
    assert response.status_code == 404
    assert response.data["error"]["code"] == "pass_not_found"


def test_signed_payload_for_unknown_token_is_404(gate_client, active_pass):
    response = gate_client.post(VERIFY, {"code": build_qr_payload("no-such-token")}, format="json")
    assert response.status_code == 404


def test_verify_reports_expired_pass(gate_client, make_gate_pass):
    expired = make_gate_pass(
        valid_from=timezone.now() - timedelta(hours=6),
        valid_until=timezone.now() - timedelta(minutes=1),
    )
    body = gate_client.post(VERIFY, {"code": expired.short_code}, format="json").data
    assert body["status"] == "EXPIRED"
    assert body["allowed_action"] is None
    assert body["blocked"]["code"] == "pass_expired"


def test_verify_reports_not_yet_valid(gate_client, make_gate_pass):
    later = make_gate_pass(valid_from=timezone.now() + timedelta(hours=2))
    body = gate_client.post(VERIFY, {"code": later.short_code}, format="json").data
    assert body["blocked"]["code"] == "pass_not_yet_valid"


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.DOCTOR, Role.ADMIN])
def test_only_gate_staff_can_verify_or_scan(login, make_user, active_pass, role):
    client = login(make_user(role))
    assert client.post(VERIFY, {"code": active_pass.short_code}, format="json").status_code == 403
    assert scan(client, active_pass, "exit").status_code == 403
    assert client.get("/api/gate-passes/movements/").status_code == 403
    assert MovementLog.objects.count() == 0


# --- G. exit and return ----------------------------------------------------


def test_full_exit_then_return(gate_client, active_pass, guard):
    exit_response = scan(gate_client, active_pass, "exit")
    assert exit_response.status_code == 201, exit_response.data
    assert exit_response.data["direction"] == "EXIT"
    active_pass.refresh_from_db()
    assert active_pass.status == GatePass.Status.EXITED

    verify = gate_client.post(VERIFY, {"code": active_pass.short_code}, format="json").data
    assert verify["allowed_action"] == "RETURN"
    assert verify["exited_at"] is not None

    return_response = scan(gate_client, active_pass, "return", method="MANUAL")
    assert return_response.status_code == 201
    assert return_response.data["is_late"] is False
    active_pass.refresh_from_db()
    assert active_pass.status == GatePass.Status.RETURNED
    assert active_pass.exit_request.status == ExitRequest.Status.COMPLETED
    assert list(MovementLog.objects.values_list("direction", "method", "recorded_by")) == [
        ("RETURN", "MANUAL", guard.pk),
        ("EXIT", "SCAN", guard.pk),
    ]
    assert {"gate_pass.exit", "gate_pass.return"} <= set(
        AuditLog.objects.values_list("action", flat=True)
    )


def test_duplicate_exit_scan_refused(gate_client, active_pass):
    scan(gate_client, active_pass, "exit")
    again = scan(gate_client, active_pass, "exit")
    assert again.status_code == 409
    assert again.data["error"]["code"] == "already_exited"
    assert MovementLog.objects.filter(direction="EXIT").count() == 1
    assert AuditLog.objects.filter(action="gate_pass.refused").exists()


def test_return_without_exit_refused(gate_client, active_pass):
    response = scan(gate_client, active_pass, "return")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "not_exited"


def test_duplicate_return_refused(gate_client, active_pass):
    scan(gate_client, active_pass, "exit")
    scan(gate_client, active_pass, "return")
    again = scan(gate_client, active_pass, "return")
    assert again.status_code == 409
    assert again.data["error"]["code"] == "already_returned"
    # And the used pass cannot be used to leave again.
    assert scan(gate_client, active_pass, "exit").data["error"]["code"] == "pass_used"


def test_expired_pass_cannot_exit_and_is_marked_expired(gate_client, make_gate_pass):
    expired = make_gate_pass(
        valid_from=timezone.now() - timedelta(hours=6),
        valid_until=timezone.now() - timedelta(minutes=1),
    )
    response = scan(gate_client, expired, "exit")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "pass_expired"
    expired.refresh_from_db()
    assert expired.status == GatePass.Status.EXPIRED


def test_pass_not_yet_valid_cannot_exit(gate_client, make_gate_pass):
    later = make_gate_pass(valid_from=timezone.now() + timedelta(hours=1))
    assert scan(gate_client, later, "exit").data["error"]["code"] == "pass_not_yet_valid"


def test_revoked_pass_cannot_exit(gate_client, make_gate_pass):
    revoked = make_gate_pass(status=GatePass.Status.REVOKED)
    assert scan(gate_client, revoked, "exit").data["error"]["code"] == "pass_revoked"


def test_late_return_is_still_recorded_but_flagged(gate_client, make_gate_pass):
    gate_pass = make_gate_pass(
        valid_from=timezone.now() - timedelta(hours=6),
        valid_until=timezone.now() - timedelta(hours=1),
        status=GatePass.Status.EXITED,
    )
    ExitRequest.objects.filter(pk=gate_pass.exit_request_id).update(
        departure_time=timezone.now() - timedelta(hours=5),
        expected_return_time=timezone.now() - timedelta(hours=1),
    )
    response = scan(gate_client, gate_pass, "return")
    assert response.status_code == 201
    assert response.data["is_late"] is True
    assert AuditLog.objects.get(action="gate_pass.return").metadata["late"] is True


def test_invalid_method_and_unknown_code(gate_client, active_pass):
    bad = gate_client.post(
        f"/api/gate-passes/{active_pass.short_code}/exit/", {"method": "TELEPATHY"}, format="json"
    )
    assert bad.status_code == 400
    missing = gate_client.post("/api/gate-passes/QQQ-777/exit/", {"method": "SCAN"}, format="json")
    assert missing.status_code == 404


def test_movement_log_lists_recent_events_without_reasons(gate_client, active_pass):
    scan(gate_client, active_pass, "exit")
    rows = gate_client.get("/api/gate-passes/movements/").data["results"]
    assert len(rows) == 1
    assert rows[0]["short_code"] == active_pass.short_code
    assert active_pass.exit_request.reason not in str(rows)


# --- concurrency -----------------------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_two_simultaneous_exit_scans_record_exactly_one(make_gate_pass, make_gate):
    gate_pass = make_gate_pass(valid_from=timezone.now() - timedelta(minutes=5))
    guards = [make_gate(), make_gate()]
    barrier = threading.Barrier(2)
    outcomes = []

    def attempt(guard):
        try:
            barrier.wait()
            services.record_movement(gate_pass.short_code, "EXIT", "SCAN", guard)
            outcomes.append("ok")
        except Conflict as exc:
            outcomes.append(exc.get_codes())
        finally:
            connection.close()

    threads = [threading.Thread(target=attempt, args=(g,)) for g in guards]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert sorted(outcomes) == ["already_exited", "ok"]
    assert MovementLog.objects.filter(gate_pass=gate_pass).count() == 1


@pytest.mark.django_db(transaction=True)
def test_two_simultaneous_decisions_only_one_wins(make_exit_request, make_student, make_warden):
    first = make_warden()
    second = make_warden(hostel=first.hostel)
    request = make_exit_request(student=make_student(hostel=first.hostel))
    barrier = threading.Barrier(2)
    outcomes = []

    def attempt(warden, approve):
        try:
            barrier.wait()
            services.decide_exit_request(
                request.pk, warden, approve=approve, remarks="ok then", override_guardian=False
            )
            outcomes.append("ok")
        except Conflict as exc:
            outcomes.append(exc.get_codes())
        finally:
            connection.close()

    threads = [
        threading.Thread(target=attempt, args=(first, True)),
        threading.Thread(target=attempt, args=(second, False)),
    ]
    for t in threads:
        t.start()
    for t in threads:
        t.join()

    assert sorted(outcomes) == ["not_pending", "ok"]
    request.refresh_from_db()
    assert GatePass.objects.filter(exit_request=request).count() == (
        1 if request.status == ExitRequest.Status.APPROVED else 0
    )
