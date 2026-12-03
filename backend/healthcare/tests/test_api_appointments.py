"""Phase 6D–H: appointments, doctor decisions, after-curfew alerts, privacy, notifications."""

import threading
from datetime import timedelta

import pytest
from django.db import connection
from django.utils import timezone

from accounts.models import Hostel, Role
from audit.models import AuditLog
from conftest import local_time
from core.exceptions import Conflict
from healthcare import services
from healthcare.models import AppointmentRequest, CurfewVisitAlert
from notifications.models import Notification

pytestmark = pytest.mark.django_db

URL = "/api/appointments/"
SECRET = "Very private symptom description"


@pytest.fixture
def doctor(make_doctor, full_schedule):
    return full_schedule(make_doctor(is_available_now=False))


def body(doctor, when=None, **extra):
    return {
        "doctor_id": doctor.pk,
        "reason": SECRET,
        "preferred_time": (when or local_time(1, 11)).isoformat(),
        **extra,
    }


# --- D. submission -------------------------------------------------------------


def test_student_requests_a_daytime_appointment(login, make_student, doctor):
    student = make_student()
    response = login(student.user).post(URL, body(doctor), format="json")

    assert response.status_code == 201, response.data
    data = response.data
    assert data["status"] == "REQUESTED"
    assert data["is_after_curfew"] is False
    assert data["doctor"] == {
        "id": doctor.user_id,
        "name": doctor.user.get_full_name(),
        "specialty": doctor.specialty,
    }
    assert not CurfewVisitAlert.objects.exists()

    note = Notification.objects.get(recipient=doctor.user)
    assert note.title == "New appointment request"
    assert SECRET not in note.message
    log = AuditLog.objects.get(action="appointment.requested")
    assert SECRET not in str(log.metadata)


def test_unknown_doctor_is_a_field_error(login, make_student, doctor):
    response = login(make_student().user).post(
        URL, {**body(doctor), "doctor_id": 999999}, format="json"
    )
    assert response.status_code == 400
    assert "doctor_id" in response.data["error"]["fields"]


def test_doctor_off_duty_at_that_time_is_refused(login, make_student, make_doctor):
    off = make_doctor(is_available_now=False)  # no schedule at all
    response = login(make_student().user).post(URL, body(off), format="json")
    assert response.status_code == 409
    assert response.data["error"]["code"] == "doctor_unavailable"
    assert not AppointmentRequest.objects.exists()


def test_available_now_doctor_takes_soon_requests_outside_schedule(
    login, make_student, make_doctor
):
    on_call = make_doctor(is_available_now=True)
    client = login(make_student().user)
    soon = client.post(URL, body(on_call, timezone.now() + timedelta(hours=1)), format="json")
    assert soon.status_code == 201
    later = client.post(URL, body(on_call, timezone.now() + timedelta(hours=8)), format="json")
    assert later.data["error"]["code"] == "doctor_unavailable"


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"reason": "ow"}, "reason"),
        ({"reason": "x" * 501}, "reason"),
        ({"preferred_time": (timezone.now() - timedelta(hours=1)).isoformat()}, "preferred_time"),
        ({"preferred_time": (timezone.now() + timedelta(days=20)).isoformat()}, "preferred_time"),
    ],
)
def test_invalid_input(login, make_student, doctor, changes, field):
    response = login(make_student().user).post(URL, {**body(doctor), **changes}, format="json")
    assert response.status_code == 400
    assert field in response.data["error"]["fields"]


def test_client_cannot_set_outcome_or_curfew_flag(login, make_student, doctor):
    response = login(make_student().user).post(
        URL,
        body(
            doctor,
            status="ACCEPTED",
            doctor_response="fine",
            is_after_curfew=False,
            when=local_time(1, 23),
        ),
        format="json",
    )
    assert response.status_code == 201
    assert response.data["status"] == "REQUESTED"
    assert response.data["is_after_curfew"] is True


def test_duplicate_and_too_many_open_requests(
    login, make_student, doctor, make_doctor, full_schedule
):
    client = login(make_student().user)
    assert client.post(URL, body(doctor), format="json").status_code == 201
    again = client.post(URL, body(doctor, local_time(2, 11)), format="json")
    assert again.data["error"]["code"] == "duplicate_request"

    others = [full_schedule(make_doctor()) for _ in range(3)]
    assert client.post(URL, body(others[0]), format="json").status_code == 201
    assert client.post(URL, body(others[1]), format="json").status_code == 201
    too_many = client.post(URL, body(others[2]), format="json")
    assert too_many.status_code == 409
    assert too_many.data["error"]["code"] == "too_many_requests"


# --- G. after-curfew routing --------------------------------------------------


def test_after_curfew_request_alerts_on_duty_warden_without_details(
    login, make_student, make_warden, doctor
):
    student = make_student()
    on_duty = make_warden(hostel=student.hostel, is_on_duty=True)
    off_duty = make_warden(hostel=student.hostel, is_on_duty=False)

    response = login(student.user).post(URL, body(doctor, local_time(1, 23)), format="json")
    assert response.status_code == 201
    assert response.data["is_after_curfew"] is True

    alert = CurfewVisitAlert.objects.get()
    assert alert.warden == on_duty
    warden_note = Notification.objects.get(recipient=on_duty.user)
    assert warden_note.kind == "CURFEW_ALERT"
    assert SECRET not in warden_note.message
    assert doctor.user.get_full_name() not in warden_note.message
    assert not Notification.objects.filter(recipient=off_duty.user).exists()
    assert Notification.objects.get(recipient=doctor.user).title == "New after-curfew request"


def test_after_curfew_falls_back_to_any_warden_of_the_hostel(
    login, make_student, make_warden, doctor
):
    student = make_student()
    warden = make_warden(hostel=student.hostel, is_on_duty=False)
    login(student.user).post(URL, body(doctor, local_time(1, 2)), format="json")
    assert CurfewVisitAlert.objects.get().warden == warden


def test_warden_alert_list_is_scoped_and_reason_free(login, make_student, make_warden, doctor):
    student = make_student()
    warden = make_warden(hostel=student.hostel)
    other = make_warden(hostel=Hostel.objects.create(name="Far Hall", curfew_time="22:00"))
    login(student.user).post(URL, body(doctor, local_time(1, 23)), format="json")

    rows = login(warden.user).get("/api/curfew-alerts/").data["results"]
    assert len(rows) == 1
    assert rows[0]["student_name"] == student.user.get_full_name()
    assert SECRET not in str(rows)
    assert doctor.user.get_full_name() not in str(rows)
    assert login(other.user).get("/api/curfew-alerts/").data["results"] == []


def test_warden_acknowledges_alert_once(login, make_student, make_warden, doctor):
    student = make_student()
    warden = make_warden(hostel=student.hostel)
    other = make_warden(hostel=Hostel.objects.create(name="Far Hall", curfew_time="22:00"))
    login(student.user).post(URL, body(doctor, local_time(1, 23)), format="json")
    alert = CurfewVisitAlert.objects.get()
    url = f"/api/curfew-alerts/{alert.pk}/acknowledge/"

    assert login(other.user).post(url).status_code == 404
    first = login(warden.user).post(url)
    assert first.status_code == 200
    assert first.data["is_acknowledged"] is True
    login(warden.user).post(url)
    assert AuditLog.objects.filter(action="curfew_alert.acknowledged").count() == 1
    open_only = login(warden.user).get("/api/curfew-alerts/", {"open": "true"}).data["results"]
    assert open_only == []


@pytest.mark.parametrize("role", [Role.STUDENT, Role.GATE_SECURITY, Role.DOCTOR, Role.ADMIN])
def test_only_wardens_see_curfew_alerts(login, make_user, role):
    assert login(make_user(role)).get("/api/curfew-alerts/").status_code == 403


# --- E. tracking and privacy -------------------------------------------------


def test_student_and_doctor_see_only_their_own(
    login, make_student, make_doctor, full_schedule, doctor
):
    me, them = make_student(), make_student()
    other_doctor = full_schedule(make_doctor())
    mine = services.submit_appointment(
        me, {"doctor": doctor, "reason": SECRET, "preferred_time": local_time(1, 11)}
    )
    theirs = services.submit_appointment(
        them, {"doctor": other_doctor, "reason": "Other", "preferred_time": local_time(1, 12)}
    )

    student_client = login(me.user)
    assert [r["id"] for r in student_client.get(URL).data["results"]] == [mine.pk]
    assert student_client.get(f"{URL}{theirs.pk}/").status_code == 404

    doctor_client = login(doctor.user)
    rows = doctor_client.get(URL).data["results"]
    assert [r["id"] for r in rows] == [mine.pk]
    assert rows[0]["reason"] == SECRET  # the addressed doctor may read it
    assert doctor_client.get(f"{URL}{theirs.pk}/").status_code == 404


@pytest.mark.parametrize("role", [Role.WARDEN, Role.GATE_SECURITY, Role.ADMIN])
def test_non_clinical_roles_cannot_reach_appointments(
    login, make_user, make_warden, make_appointment, role
):
    appointment = make_appointment(reason=SECRET)
    user = (
        make_warden(hostel=appointment.student.hostel).user
        if role == Role.WARDEN
        else make_user(role)
    )
    client = login(user)
    for response in (
        client.get(URL),
        client.get(f"{URL}{appointment.pk}/"),
        client.post(f"{URL}{appointment.pk}/decision/", {"decision": "ACCEPT"}, format="json"),
    ):
        assert response.status_code == 403
        assert SECRET not in str(response.data)


def test_doctor_filters_inbox(login, make_appointment, doctor):
    first = make_appointment(doctor=doctor, preferred_time=local_time(2, 10))
    second = make_appointment(doctor=doctor, preferred_time=local_time(1, 10))
    make_appointment(doctor=doctor, status="CANCELLED")
    rows = login(doctor.user).get(URL, {"status": "REQUESTED"}).data["results"]
    assert [r["id"] for r in rows] == [second.pk, first.pk]  # soonest first


# --- F. doctor decisions --------------------------------------------------------


@pytest.mark.parametrize(
    ("decision", "status", "title"),
    [
        ("ACCEPT", "ACCEPTED", "Appointment accepted"),
        ("DEFER", "DEFERRED", "Appointment deferred"),
        ("REDIRECT", "REDIRECTED", "Please visit the MC in person"),
    ],
)
def test_doctor_decisions(login, make_appointment, doctor, decision, status, title):
    appointment = make_appointment(doctor=doctor)
    response = login(doctor.user).post(
        f"{URL}{appointment.pk}/decision/",
        {"decision": decision, "response": "Come to room 2 at 4 pm."},
        format="json",
    )
    assert response.status_code == 200, response.data
    assert response.data["status"] == status
    assert response.data["responded_at"] is not None
    note = Notification.objects.get(recipient=appointment.student.user)
    assert note.title == title
    assert "room 2" not in note.message  # the response itself stays in the app's detail view
    assert AuditLog.objects.filter(action=f"appointment.{status.lower()}").exists()


def test_defer_and_redirect_need_a_message(login, make_appointment, doctor):
    appointment = make_appointment(doctor=doctor)
    client = login(doctor.user)
    for decision in ("DEFER", "REDIRECT"):
        response = client.post(
            f"{URL}{appointment.pk}/decision/", {"decision": decision}, format="json"
        )
        assert response.status_code == 400
        assert "response" in response.data["error"]["fields"]
    accept = client.post(f"{URL}{appointment.pk}/decision/", {"decision": "ACCEPT"}, format="json")
    assert accept.status_code == 200


def test_status_transitions_are_one_way(login, make_appointment, doctor):
    appointment = make_appointment(doctor=doctor)
    client = login(doctor.user)
    client.post(f"{URL}{appointment.pk}/decision/", {"decision": "ACCEPT"}, format="json")
    again = client.post(
        f"{URL}{appointment.pk}/decision/",
        {"decision": "REDIRECT", "response": "Come in"},
        format="json",
    )
    assert again.status_code == 409
    assert again.data["error"]["code"] == "not_pending"


def test_doctor_cannot_answer_another_doctors_request(login, make_appointment, make_doctor, doctor):
    appointment = make_appointment(doctor=doctor)
    response = login(make_doctor().user).post(
        f"{URL}{appointment.pk}/decision/", {"decision": "ACCEPT"}, format="json"
    )
    assert response.status_code == 404
    appointment.refresh_from_db()
    assert appointment.status == "REQUESTED"


def test_student_cannot_decide(login, make_appointment):
    appointment = make_appointment()
    response = login(appointment.student.user).post(
        f"{URL}{appointment.pk}/decision/", {"decision": "ACCEPT"}, format="json"
    )
    assert response.status_code == 403


# --- cancellation ---------------------------------------------------------------


def test_student_cancels_and_doctor_is_told(login, make_appointment, doctor):
    appointment = make_appointment(doctor=doctor)
    response = login(appointment.student.user).post(f"{URL}{appointment.pk}/cancel/")
    assert response.status_code == 200
    assert response.data["status"] == "CANCELLED"
    assert Notification.objects.filter(
        recipient=doctor.user, title="Appointment cancelled"
    ).exists()
    again = login(appointment.student.user).post(f"{URL}{appointment.pk}/cancel/")
    assert again.data["error"]["code"] == "not_cancellable"


def test_cancelled_after_curfew_visit_shows_on_the_alert(login, make_student, make_warden, doctor):
    student = make_student()
    warden = make_warden(hostel=student.hostel)
    created = login(student.user).post(URL, body(doctor, local_time(1, 23)), format="json").data
    login(student.user).post(f"{URL}{created['id']}/cancel/")
    rows = login(warden.user).get("/api/curfew-alerts/").data["results"]
    assert rows[0]["visit_cancelled"] is True


def test_cannot_cancel_someone_elses(login, make_student, make_appointment):
    appointment = make_appointment()
    assert login(make_student().user).post(f"{URL}{appointment.pk}/cancel/").status_code == 404


# --- concurrency ------------------------------------------------------------------


@pytest.mark.django_db(transaction=True)
def test_simultaneous_answers_only_one_wins(make_appointment, make_doctor, full_schedule):
    doctor = full_schedule(make_doctor())
    appointment = make_appointment(doctor=doctor)
    barrier = threading.Barrier(2)
    outcomes = []

    def attempt(decision):
        try:
            barrier.wait()
            services.decide_appointment(
                appointment.pk, doctor, decision=decision, response="ok then"
            )
            outcomes.append("ok")
        except Conflict as exc:
            outcomes.append(exc.get_codes())
        finally:
            connection.close()

    threads = [threading.Thread(target=attempt, args=(d,)) for d in ("ACCEPT", "REDIRECT")]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    assert sorted(outcomes) == ["not_pending", "ok"]
