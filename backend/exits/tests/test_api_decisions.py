"""Phase 5C–E: warden decisions, guardian confirmation links, gate pass issue."""

from datetime import timedelta

import pytest
from django.utils import timezone

from accounts.models import Hostel, Role
from audit.models import AuditLog
from conftest import local_time
from exits.models import ConfirmationStatus, ExitRequest, GatePass, GuardianConfirmation
from exits.tokens import new_guardian_link_token, read_qr_payload
from notifications.models import Notification

pytestmark = pytest.mark.django_db

URL = "/api/exit-requests/"


@pytest.fixture
def warden(make_warden):
    return make_warden()


@pytest.fixture
def pending(make_exit_request, make_student, warden):
    return make_exit_request(
        student=make_student(hostel=warden.hostel),
        departure_time=local_time(1, 10),
        expected_return_time=local_time(1, 14),
    )


def decide(client, request_id, **body):
    return client.post(f"{URL}{request_id}/decision/", body, format="json")


# --- C. warden approval / rejection -------------------------------------------


def test_warden_approves_and_pass_is_issued(login, warden, pending):
    response = decide(login(warden.user), pending.pk, decision="APPROVE", remarks="Have fun")

    assert response.status_code == 200, response.data
    assert response.data["status"] == "APPROVED"
    assert response.data["reviewed_by"]["id"] == warden.user_id
    assert response.data["warden_remarks"] == "Have fun"

    gate_pass = GatePass.objects.get(exit_request=pending)
    assert gate_pass.status == GatePass.Status.ACTIVE
    assert gate_pass.valid_from == local_time(1, 9, 30)
    assert gate_pass.valid_until == local_time(1, 14)
    assert response.data["gate_pass"]["status"] == "ACTIVE"

    student = pending.student.user
    assert Notification.objects.filter(recipient=student, title="Exit request approved").exists()
    actions = set(AuditLog.objects.values_list("action", flat=True))
    assert {"exit_request.approved", "gate_pass.issued"} <= actions


def test_warden_rejects_with_reason(login, warden, pending):
    response = decide(login(warden.user), pending.pk, decision="REJECT", remarks="Exams tomorrow")
    assert response.status_code == 200
    assert response.data["status"] == "REJECTED"
    assert not GatePass.objects.filter(exit_request=pending).exists()
    assert AuditLog.objects.filter(action="exit_request.rejected").exists()


def test_rejection_needs_a_remark(login, warden, pending):
    response = decide(login(warden.user), pending.pk, decision="REJECT", remarks=" ")
    assert response.status_code == 400
    assert "remarks" in response.data["error"]["fields"]


def test_invalid_decision_value(login, warden, pending):
    response = decide(login(warden.user), pending.pk, decision="MAYBE")
    assert response.status_code == 400


def test_cannot_decide_twice(login, warden, pending):
    client = login(warden.user)
    assert decide(client, pending.pk, decision="APPROVE").status_code == 200
    again = decide(client, pending.pk, decision="REJECT", remarks="Changed my mind")
    assert again.status_code == 409
    assert again.data["error"]["code"] == "not_pending"
    assert GatePass.objects.filter(exit_request=pending).count() == 1


def test_cannot_approve_trip_that_already_ended(login, warden, pending):
    ExitRequest.objects.filter(pk=pending.pk).update(
        departure_time=timezone.now() - timedelta(hours=4),
        expected_return_time=timezone.now() - timedelta(hours=1),
    )
    response = decide(login(warden.user), pending.pk, decision="APPROVE")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "request_out_of_date"


def test_warden_of_another_hostel_cannot_decide(login, make_warden, pending):
    elsewhere = make_warden(hostel=Hostel.objects.create(name="Far Hall", curfew_time="22:00"))
    response = decide(login(elsewhere.user), pending.pk, decision="APPROVE")
    assert response.status_code == 404
    pending.refresh_from_db()
    assert pending.status == ExitRequest.Status.PENDING_WARDEN


@pytest.mark.parametrize("role", [Role.STUDENT, Role.GATE_SECURITY, Role.DOCTOR, Role.ADMIN])
def test_other_roles_cannot_decide(login, make_user, pending, role):
    user = pending.student.user if role == Role.STUDENT else make_user(role)
    response = decide(login(user), pending.pk, decision="APPROVE")
    assert response.status_code == 403
    pending.refresh_from_db()
    assert pending.status == ExitRequest.Status.PENDING_WARDEN


# --- D. guardian confirmation ------------------------------------------------


@pytest.fixture
def guardian_request(make_exit_request, make_student, warden):
    """A request waiting for the guardian, plus the raw link token."""
    student = make_student(hostel=warden.hostel)
    request = make_exit_request(
        student=student,
        departure_time=local_time(1, 18),
        expected_return_time=local_time(2, 12),
        status=ExitRequest.Status.PENDING_GUARDIAN,
        requires_guardian_confirmation=True,
    )
    raw, token_hash = new_guardian_link_token()
    GuardianConfirmation.objects.create(
        exit_request=request,
        guardian=student.guardians.first(),
        token_hash=token_hash,
        expires_at=timezone.now() + timedelta(hours=24),
    )
    return request, raw


def guardian_url(raw):
    return f"/api/guardian-confirmations/{raw}/"


def test_guardian_sees_minimal_trip_details(api_client, guardian_request):
    request, raw = guardian_request
    response = api_client.get(guardian_url(raw))
    assert response.status_code == 200
    assert response.data["destination"] == request.destination
    assert response.data["can_respond"] is True
    # Private details are not on the guardian page.
    assert "reason" not in response.data
    assert request.student.registration_no not in str(response.data)


def test_guardian_confirms_then_request_goes_to_warden(api_client, guardian_request, warden):
    request, raw = guardian_request
    response = api_client.post(guardian_url(raw), {"decision": "CONFIRM"}, format="json")
    assert response.status_code == 200
    assert response.data["status"] == "CONFIRMED"

    request.refresh_from_db()
    assert request.status == ExitRequest.Status.PENDING_WARDEN
    log = AuditLog.objects.get(action="guardian.confirmed")
    assert log.actor is None
    assert Notification.objects.filter(recipient=warden.user, title="New exit request").exists()


def test_link_works_only_once(api_client, guardian_request):
    _, raw = guardian_request
    assert (
        api_client.post(guardian_url(raw), {"decision": "CONFIRM"}, format="json").status_code
        == 200
    )
    again = api_client.post(guardian_url(raw), {"decision": "DECLINE"}, format="json")
    assert again.status_code == 409
    assert again.data["error"]["code"] == "already_answered"


def test_unknown_link_is_404(api_client, guardian_request):
    assert api_client.get(guardian_url("not-a-real-token")).status_code == 404
    response = api_client.post(guardian_url("nope"), {"decision": "CONFIRM"}, format="json")
    assert response.status_code == 404


def test_expired_link_is_refused_and_marked(api_client, guardian_request):
    request, raw = guardian_request
    GuardianConfirmation.objects.filter(exit_request=request).update(
        created_at=timezone.now() - timedelta(hours=30),
        expires_at=timezone.now() - timedelta(hours=1),
    )
    assert api_client.get(guardian_url(raw)).data["can_respond"] is False
    response = api_client.post(guardian_url(raw), {"decision": "CONFIRM"}, format="json")
    assert response.status_code == 410
    assert response.data["error"]["code"] == "link_expired"
    confirmation = GuardianConfirmation.objects.get(exit_request=request)
    assert confirmation.status == ConfirmationStatus.EXPIRED
    request.refresh_from_db()
    assert request.status == ExitRequest.Status.PENDING_GUARDIAN


def test_link_closed_after_student_cancels(api_client, login, guardian_request):
    request, raw = guardian_request
    login(request.student.user).post(f"{URL}{request.pk}/cancel/")
    response = api_client.post(guardian_url(raw), {"decision": "CONFIRM"}, format="json")
    assert response.status_code == 409


def test_warden_cannot_approve_without_guardian_unless_override(login, warden, guardian_request):
    request, raw = guardian_request
    client = login(warden.user)

    blocked = decide(client, request.pk, decision="APPROVE")
    assert blocked.status_code == 409
    assert blocked.data["error"]["code"] == "guardian_confirmation_required"

    no_reason = decide(client, request.pk, decision="APPROVE", override_guardian=True)
    assert no_reason.status_code == 400

    ok = decide(
        client,
        request.pk,
        decision="APPROVE",
        override_guardian=True,
        remarks="Spoke to her mother by phone",
    )
    assert ok.status_code == 200
    assert ok.data["status"] == "APPROVED"
    # The open link is closed so a late answer cannot change anything.
    assert ok.data["guardian_confirmation"]["status"] == "EXPIRED"
    log = AuditLog.objects.get(action="exit_request.approved")
    assert log.metadata["guardian_override"] is True


def test_guardian_decline_requires_override_to_approve(api_client, login, warden, guardian_request):
    request, raw = guardian_request
    api_client.post(guardian_url(raw), {"decision": "DECLINE"}, format="json")
    request.refresh_from_db()
    assert request.status == ExitRequest.Status.PENDING_WARDEN

    client = login(warden.user)
    detail = client.get(f"{URL}{request.pk}/").data
    assert detail["guardian_confirmation"]["status"] == "DECLINED"
    assert decide(client, request.pk, decision="APPROVE").status_code == 409


def test_confirmed_request_can_be_approved_normally(api_client, login, warden, guardian_request):
    request, raw = guardian_request
    api_client.post(guardian_url(raw), {"decision": "CONFIRM"}, format="json")
    response = decide(login(warden.user), request.pk, decision="APPROVE")
    assert response.status_code == 200
    assert (
        AuditLog.objects.get(action="exit_request.approved").metadata["guardian_override"] is False
    )


# --- E. QR gate pass for the student ---------------------------------------


def test_student_gets_own_qr_pass(login, warden, pending):
    decide(login(warden.user), pending.pk, decision="APPROVE")
    response = login(pending.student.user).get(f"{URL}{pending.pk}/gate-pass/")
    assert response.status_code == 200
    gate_pass = GatePass.objects.get(exit_request=pending)
    assert read_qr_payload(response.data["qr_payload"]) == gate_pass.token
    assert response.data["short_code"] == gate_pass.short_code


def test_no_pass_before_approval(login, pending):
    response = login(pending.student.user).get(f"{URL}{pending.pk}/gate-pass/")
    assert response.status_code == 404
    assert response.data["error"]["code"] == "no_gate_pass"


def test_warden_and_other_students_cannot_fetch_the_qr(login, warden, pending, make_student):
    decide(login(warden.user), pending.pk, decision="APPROVE")
    assert login(warden.user).get(f"{URL}{pending.pk}/gate-pass/").status_code == 403
    assert login(make_student().user).get(f"{URL}{pending.pk}/gate-pass/").status_code == 404
