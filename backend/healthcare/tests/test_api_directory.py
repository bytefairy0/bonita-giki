"""Phase 6A–C: doctor directory, profiles and availability."""

import pytest

from accounts.models import Role
from audit.models import AuditLog
from healthcare.models import AvailabilitySlot

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.GATE_SECURITY, Role.ADMIN])
def test_any_signed_in_user_can_read_the_directory(login, make_user, make_doctor, role):
    doctor = make_doctor()
    response = login(make_user(role)).get("/api/doctors/")
    assert response.status_code == 200
    assert [d["id"] for d in response.data] == [doctor.user_id]
    assert doctor.user.email not in str(response.data)


def test_directory_needs_sign_in(api_client, make_doctor):
    make_doctor()
    assert api_client.get("/api/doctors/").status_code == 403


def test_directory_filters_and_hides_inactive(login, make_user, make_doctor, full_schedule):
    on = full_schedule(make_doctor(is_available_now=True, specialty="Gynaecologist"))
    off = make_doctor(is_available_now=False)
    gone = make_doctor()
    gone.user.is_active = False
    gone.user.save()
    client = login(make_user(Role.STUDENT))

    assert {d["id"] for d in client.get("/api/doctors/").data} == {on.user_id, off.user_id}
    assert [d["id"] for d in client.get("/api/doctors/", {"available": "true"}).data] == [
        on.user_id
    ]
    by_specialty = client.get("/api/doctors/", {"specialty": "gynaecologist"}).data
    assert [d["id"] for d in by_specialty] == [on.user_id]
    profile = client.get(f"/api/doctors/{on.user_id}/").data
    assert profile["on_duty_now"] is True
    assert len(profile["availability_slots"]) == 7
    assert client.get(f"/api/doctors/{gone.user_id}/").status_code == 404


def test_doctor_toggles_available_now(login, make_doctor):
    doctor = make_doctor(is_available_now=False)
    client = login(doctor.user)
    response = client.patch("/api/doctors/me/", {"is_available_now": True}, format="json")
    assert response.status_code == 200
    assert response.data["is_available_now"] is True
    doctor.refresh_from_db()
    assert doctor.is_available_now
    assert AuditLog.objects.filter(action="doctor.status_changed").exists()
    assert client.patch("/api/doctors/me/", {}, format="json").status_code == 400


def test_doctor_replaces_weekly_schedule(login, make_doctor):
    doctor = make_doctor()
    AvailabilitySlot.objects.create(
        doctor=doctor, day_of_week=0, start_time="08:00", end_time="10:00"
    )
    slots = [
        {"day_of_week": 2, "start_time": "14:00", "end_time": "18:00"},
        {"day_of_week": 2, "start_time": "09:00", "end_time": "12:00"},
        {"day_of_week": 4, "start_time": "09:00", "end_time": "12:00"},
    ]
    response = login(doctor.user).put(
        "/api/doctors/me/availability/", {"slots": slots}, format="json"
    )
    assert response.status_code == 200, response.data
    assert [(s["day_of_week"], s["start_time"]) for s in response.data] == [
        (2, "09:00:00"),
        (2, "14:00:00"),
        (4, "09:00:00"),
    ]
    assert doctor.availability_slots.count() == 3


@pytest.mark.parametrize(
    "slots",
    [
        [
            {"day_of_week": 1, "start_time": "09:00", "end_time": "12:00"},
            {"day_of_week": 1, "start_time": "11:00", "end_time": "13:00"},
        ],
        [{"day_of_week": 1, "start_time": "12:00", "end_time": "09:00"}],
        [{"day_of_week": 9, "start_time": "09:00", "end_time": "10:00"}],
    ],
    ids=["overlap", "backwards", "bad-weekday"],
)
def test_invalid_schedules_are_rejected_without_changes(login, make_doctor, slots):
    doctor = make_doctor()
    AvailabilitySlot.objects.create(
        doctor=doctor, day_of_week=0, start_time="08:00", end_time="10:00"
    )
    response = login(doctor.user).put(
        "/api/doctors/me/availability/", {"slots": slots}, format="json"
    )
    assert response.status_code == 400
    assert doctor.availability_slots.count() == 1  # untouched


def test_empty_schedule_is_allowed(login, make_doctor):
    doctor = make_doctor()
    response = login(doctor.user).put("/api/doctors/me/availability/", {"slots": []}, format="json")
    assert response.status_code == 200
    assert response.data == []


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.ADMIN])
def test_only_doctors_manage_availability(login, make_user, role):
    client = login(make_user(role))
    assert (
        client.put("/api/doctors/me/availability/", {"slots": []}, format="json").status_code == 403
    )
    assert (
        client.patch("/api/doctors/me/", {"is_available_now": True}, format="json").status_code
        == 403
    )
