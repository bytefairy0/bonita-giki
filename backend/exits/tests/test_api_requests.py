"""Phase 5A–B: submitting, listing, tracking and cancelling exit requests."""

from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

from accounts.models import Hostel, Role
from audit.models import AuditLog
from conftest import local_time
from exits.models import ConfirmationStatus, ExitRequest, GatePass, GuardianConfirmation
from notifications.models import Notification

pytestmark = pytest.mark.django_db

URL = "/api/exit-requests/"


def payload(depart=None, back=None, **extra):
    depart = depart or local_time(1, 10)
    back = back or local_time(1, 14)
    return {
        "reason": "Groceries",
        "destination": "Topi bazaar",
        "departure_time": depart.isoformat(),
        "expected_return_time": back.isoformat(),
        **extra,
    }


# --- A. submission ------------------------------------------------------------


def test_student_submits_daytime_request_straight_to_warden(login, make_student, make_warden):
    student = make_student()
    warden = make_warden(hostel=student.hostel)
    response = login(student.user).post(URL, payload(), format="json")

    assert response.status_code == 201, response.data
    body = response.data
    assert body["status"] == "PENDING_WARDEN"
    assert body["requires_guardian_confirmation"] is False
    assert body["student"]["registration_no"] == student.registration_no
    assert body["gate_pass"] is None
    assert len(mail.outbox) == 0
    assert Notification.objects.filter(recipient=warden.user, title="New exit request").exists()
    assert AuditLog.objects.filter(
        action="exit_request.submitted", target_id=str(body["id"])
    ).exists()


def test_overnight_request_waits_for_guardian_and_emails_link(
    login, make_student, django_capture_on_commit_callbacks
):
    student = make_student()
    # The email is sent only once the transaction commits.
    with django_capture_on_commit_callbacks(execute=True):
        response = login(student.user).post(
            URL, payload(local_time(1, 18), local_time(2, 12)), format="json"
        )

    assert response.status_code == 201, response.data
    body = response.data
    assert body["status"] == "PENDING_GUARDIAN"
    assert body["requires_guardian_confirmation"] is True
    assert "Overnight stay" in body["guardian_reasons"]
    assert body["guardian_confirmation"]["status"] == "PENDING"

    confirmation = GuardianConfirmation.objects.get(exit_request_id=body["id"])
    assert len(mail.outbox) == 1
    email = mail.outbox[0]
    assert email.to == [confirmation.guardian.email]
    assert "/guardian/confirm/" in email.body
    # The private reason is not shared in the email.
    assert "Groceries" not in email.body


def test_guardian_required_but_none_on_file_goes_to_warden(login, make_student):
    student = make_student()
    student.guardians.all().delete()
    response = login(student.user).post(
        URL, payload(local_time(1, 18), local_time(2, 12)), format="json"
    )
    assert response.status_code == 201
    assert response.data["status"] == "PENDING_WARDEN"
    assert response.data["requires_guardian_confirmation"] is True


def test_client_cannot_choose_status_or_skip_guardian(login, make_student):
    student = make_student()
    response = login(student.user).post(
        URL,
        payload(
            local_time(1, 18),
            local_time(2, 12),
            status="APPROVED",
            requires_guardian_confirmation=False,
        ),
        format="json",
    )
    assert response.status_code == 201
    assert response.data["status"] == "PENDING_GUARDIAN"
    assert response.data["requires_guardian_confirmation"] is True


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"reason": ""}, "reason"),
        ({"destination": "  "}, "destination"),
        ({"departure_time": "not a date"}, "departure_time"),
        ({"reason": "x" * 256}, "reason"),
    ],
)
def test_invalid_input_returns_field_errors(login, make_student, changes, field):
    response = login(make_student().user).post(URL, {**payload(), **changes}, format="json")
    assert response.status_code == 400
    assert response.data["error"]["code"] == "invalid"
    assert field in response.data["error"]["fields"]


def test_past_departure_rejected(login, make_student):
    past = timezone.now() - timedelta(hours=2)
    response = login(make_student().user).post(
        URL, payload(past, past + timedelta(hours=1)), format="json"
    )
    assert response.status_code == 400
    assert "departure_time" in response.data["error"]["fields"]


def test_trip_too_long_or_too_far_ahead_rejected(login, make_student):
    client = login(make_student().user)
    too_long = client.post(URL, payload(local_time(1, 10), local_time(9, 10)), format="json")
    assert "expected_return_time" in too_long.data["error"]["fields"]
    too_far = client.post(URL, payload(local_time(40, 10), local_time(40, 12)), format="json")
    assert "departure_time" in too_far.data["error"]["fields"]


def test_overlapping_open_request_is_refused(login, make_student):
    client = login(make_student().user)
    assert client.post(URL, payload(), format="json").status_code == 201
    response = client.post(URL, payload(local_time(1, 12), local_time(1, 16)), format="json")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "overlapping_request"
    # A separate, non-overlapping trip is fine.
    assert (
        client.post(URL, payload(local_time(2, 10), local_time(2, 12)), format="json").status_code
        == 201
    )


@pytest.mark.parametrize("role", [Role.WARDEN, Role.GATE_SECURITY, Role.DOCTOR, Role.ADMIN])
def test_only_students_can_submit(login, make_user, make_warden, role):
    user = make_warden().user if role == Role.WARDEN else make_user(role)
    response = login(user).post(URL, payload(), format="json")
    assert response.status_code == 403


def test_anonymous_cannot_list_or_submit(api_client):
    assert api_client.get(URL).status_code == 403
    assert api_client.post(URL, payload(), format="json").status_code == 403


# --- B. listing and status tracking ------------------------------------------


def test_student_sees_only_own_requests(login, make_student, make_exit_request):
    me, other = make_student(), make_student()
    mine = make_exit_request(student=me)
    theirs = make_exit_request(student=other)
    client = login(me.user)

    ids = [row["id"] for row in client.get(URL).data["results"]]
    assert ids == [mine.pk]
    assert client.get(f"{URL}{mine.pk}/").status_code == 200
    # Another student's request is indistinguishable from a missing one.
    assert client.get(f"{URL}{theirs.pk}/").status_code == 404


def test_warden_sees_only_own_hostel(login, make_student, make_warden, make_exit_request):
    other_hostel = Hostel.objects.create(name="Other Hall", curfew_time="22:00")
    warden = make_warden()
    mine = make_exit_request(student=make_student(hostel=warden.hostel))
    elsewhere = make_exit_request(student=make_student(hostel=other_hostel))
    client = login(warden.user)

    assert [r["id"] for r in client.get(URL).data["results"]] == [mine.pk]
    assert client.get(f"{URL}{elsewhere.pk}/").status_code == 404


def test_warden_filters_by_status_search_and_out(
    login, make_student, make_warden, make_exit_request, make_gate_pass
):
    warden = make_warden()
    ayesha = make_student(hostel=warden.hostel, user=None)
    ayesha.user.first_name = "Ayesha"
    ayesha.user.save()
    pending = make_exit_request(student=ayesha)
    approved = make_exit_request(
        student=make_student(hostel=warden.hostel),
        status=ExitRequest.Status.APPROVED,
        reviewed_by=warden,
        reviewed_at=timezone.now(),
    )
    make_gate_pass(exit_request=approved, status=GatePass.Status.EXITED)
    client = login(warden.user)

    by_status = client.get(URL, {"status": "PENDING_WARDEN,PENDING_GUARDIAN"}).data["results"]
    assert [r["id"] for r in by_status] == [pending.pk]
    assert [r["id"] for r in client.get(URL, {"q": "ayes"}).data["results"]] == [pending.pk]
    out = client.get(URL, {"out": "true"}).data["results"]
    assert [r["id"] for r in out] == [approved.pk]
    assert out[0]["gate_pass"]["status"] == "EXITED"
    # Unknown status values are ignored rather than erroring.
    assert client.get(URL, {"status": "NOPE"}).status_code == 200


def test_list_has_constant_query_count(
    login, make_student, make_warden, make_exit_request, django_assert_max_num_queries
):
    warden = make_warden()
    for _ in range(5):
        make_exit_request(student=make_student(hostel=warden.hostel))
    client = login(warden.user)
    with django_assert_max_num_queries(10):
        assert len(client.get(URL).data["results"]) == 5


def test_overdue_flag(login, make_student, make_exit_request, make_gate_pass, make_warden):
    student = make_student()
    request = make_exit_request(
        student=student,
        status=ExitRequest.Status.APPROVED,
        reviewed_by=make_warden(),
        reviewed_at=timezone.now(),
    )
    ExitRequest.objects.filter(pk=request.pk).update(
        departure_time=timezone.now() - timedelta(hours=5),
        expected_return_time=timezone.now() - timedelta(hours=1),
    )
    make_gate_pass(
        exit_request=request,
        status=GatePass.Status.EXITED,
        valid_from=timezone.now() - timedelta(hours=6),
        valid_until=timezone.now() - timedelta(hours=1),
    )
    body = login(student.user).get(f"{URL}{request.pk}/").data
    assert body["is_overdue"] is True


# --- cancellation --------------------------------------------------------------


def test_student_cancels_pending_request_and_link_closes(login, make_student):
    student = make_student()
    client = login(student.user)
    created = client.post(URL, payload(local_time(1, 18), local_time(2, 12)), format="json").data

    response = client.post(f"{URL}{created['id']}/cancel/")
    assert response.status_code == 200
    assert response.data["status"] == "CANCELLED"
    assert GuardianConfirmation.objects.get(exit_request_id=created["id"]).status == (
        ConfirmationStatus.EXPIRED
    )
    assert AuditLog.objects.filter(action="exit_request.cancelled").exists()


def test_cancelling_approved_request_revokes_unused_pass(
    login, make_student, make_exit_request, make_gate_pass, make_warden
):
    student = make_student()
    request = make_exit_request(
        student=student,
        status=ExitRequest.Status.APPROVED,
        reviewed_by=make_warden(),
        reviewed_at=timezone.now(),
    )
    gate_pass = make_gate_pass(exit_request=request)
    response = login(student.user).post(f"{URL}{request.pk}/cancel/")
    assert response.status_code == 200
    gate_pass.refresh_from_db()
    assert gate_pass.status == GatePass.Status.REVOKED


def test_cannot_cancel_after_leaving(
    login, make_student, make_exit_request, make_gate_pass, make_warden
):
    student = make_student()
    request = make_exit_request(
        student=student,
        status=ExitRequest.Status.APPROVED,
        reviewed_by=make_warden(),
        reviewed_at=timezone.now(),
    )
    make_gate_pass(exit_request=request, status=GatePass.Status.EXITED)
    response = login(student.user).post(f"{URL}{request.pk}/cancel/")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "not_cancellable"


def test_cannot_cancel_someone_elses_request(login, make_student, make_exit_request):
    other = make_exit_request()
    response = login(make_student().user).post(f"{URL}{other.pk}/cancel/")
    assert response.status_code == 404
    other.refresh_from_db()
    assert other.status == ExitRequest.Status.PENDING_WARDEN
