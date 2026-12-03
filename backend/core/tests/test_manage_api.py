"""Phase 7: administrator statistics and audit log."""

import pytest
from django.utils import timezone

from accounts.models import Role
from audit.models import AuditLog
from audit.services import record_action
from exits.models import ExitRequest, GatePass

pytestmark = pytest.mark.django_db

SECRET = "Very private symptom description"


def test_stats_are_counts_without_personal_or_health_data(
    login, make_user, make_appointment, make_gate_pass, make_exit_request
):
    admin = make_user(Role.ADMIN)
    make_appointment(reason=SECRET)
    make_exit_request()
    out = make_gate_pass(status=GatePass.Status.EXITED)
    ExitRequest.objects.filter(pk=out.exit_request_id).update(
        departure_time=timezone.now() - timezone.timedelta(hours=5),
        expected_return_time=timezone.now() - timezone.timedelta(hours=1),
    )

    data = login(admin).get("/api/manage/stats/").data
    assert data["users_by_role"]["ADMIN"] == 1
    assert data["exit_requests_by_status"]["PENDING_WARDEN"] == 1
    assert data["exit_requests_by_status"]["APPROVED"] == 1
    assert data["students_out_now"] == 1
    assert data["students_overdue"] == 1
    assert data["appointments_by_status"]["REQUESTED"] == 1
    assert set(data["appointments_by_status"]) == {
        "REQUESTED",
        "ACCEPTED",
        "DEFERRED",
        "REDIRECTED",
        "CANCELLED",
    }
    assert SECRET not in str(data)


def test_audit_log_lists_filters_and_is_itself_audited(login, make_user):
    admin = make_user(Role.ADMIN)
    warden = make_user(Role.WARDEN, email="warden.x@example.test")
    record_action(warden, "exit_request.approved", warden, guardian_override=False)
    record_action(warden, "exit_request.rejected", warden)
    record_action(None, "guardian.confirmed", warden)
    client = login(admin)

    everything = client.get("/api/manage/audit-log/").data
    assert everything["count"] == 3
    by_action = client.get("/api/manage/audit-log/", {"action": "exit_request"}).data["results"]
    assert {r["action"] for r in by_action} == {"exit_request.approved", "exit_request.rejected"}
    by_actor = client.get("/api/manage/audit-log/", {"actor": "warden.x"}).data["results"]
    assert len(by_actor) == 2
    assert by_actor[0]["actor"]["email"] == "warden.x@example.test"

    views = AuditLog.objects.filter(action="audit_log.viewed", actor=admin)
    assert views.count() == 3
    assert views.filter(metadata__filter_action="exit_request").exists()


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.GATE_SECURITY, Role.DOCTOR])
def test_only_admins_reach_manage_endpoints(login, make_user, role):
    client = login(make_user(role))
    assert client.get("/api/manage/stats/").status_code == 403
    assert client.get("/api/manage/audit-log/").status_code == 403
    assert not AuditLog.objects.filter(action="audit_log.viewed").exists()


def test_manage_needs_sign_in(api_client):
    assert api_client.get("/api/manage/stats/").status_code == 403
