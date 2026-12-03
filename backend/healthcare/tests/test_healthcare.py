from datetime import time, timedelta

import pytest
from django.db import IntegrityError
from django.utils import timezone

from healthcare.models import AppointmentRequest, AvailabilitySlot, CurfewVisitAlert
from healthcare.serializers import (
    AppointmentRequestSerializer,
    CurfewVisitAlertSerializer,
    DoctorDirectorySerializer,
)

pytestmark = pytest.mark.django_db


# ------------------------------------------------------------------ models


def test_slot_must_end_after_it_starts(make_doctor):
    with pytest.raises(IntegrityError):
        AvailabilitySlot.objects.create(
            doctor=make_doctor(), day_of_week=0, start_time=time(17), end_time=time(9)
        )


def test_slot_weekday_is_bounded(make_doctor):
    with pytest.raises(IntegrityError):
        AvailabilitySlot.objects.create(
            doctor=make_doctor(), day_of_week=7, start_time=time(9), end_time=time(10)
        )


def test_doctor_cannot_have_two_slots_starting_together(make_doctor):
    doctor = make_doctor()
    AvailabilitySlot.objects.create(
        doctor=doctor, day_of_week=1, start_time=time(9), end_time=time(12)
    )
    with pytest.raises(IntegrityError):
        AvailabilitySlot.objects.create(
            doctor=doctor, day_of_week=1, start_time=time(9), end_time=time(10)
        )


def test_new_appointment_is_requested(make_appointment):
    appointment = make_appointment()
    assert appointment.status == AppointmentRequest.Status.REQUESTED
    assert appointment.responded_at is None


@pytest.mark.parametrize("status", ["ACCEPTED", "DEFERRED", "REDIRECTED"])
def test_doctor_decision_requires_response_time(make_appointment, status):
    with pytest.raises(IntegrityError):
        make_appointment(status=status)


def test_unknown_appointment_status_rejected(make_appointment):
    with pytest.raises(IntegrityError):
        make_appointment(status="DIAGNOSED")


def test_one_curfew_alert_per_appointment(make_appointment, make_warden):
    appointment = make_appointment(is_after_curfew=True)
    warden = make_warden()
    CurfewVisitAlert.objects.create(appointment=appointment, warden=warden)
    with pytest.raises(IntegrityError):
        CurfewVisitAlert.objects.create(appointment=appointment, warden=warden)


def test_alert_acknowledgement_is_derived_from_timestamp(make_appointment, make_warden):
    alert = CurfewVisitAlert.objects.create(appointment=make_appointment(), warden=make_warden())
    assert not alert.is_acknowledged
    alert.acknowledged_at = timezone.now()
    assert alert.is_acknowledged


# ------------------------------------------------------ privacy (serializers)


def test_warden_alert_never_contains_health_details(make_appointment, make_warden):
    appointment = make_appointment(reason="Very private symptom description", is_after_curfew=True)
    alert = CurfewVisitAlert.objects.create(appointment=appointment, warden=make_warden())

    data = CurfewVisitAlertSerializer(alert).data

    assert set(data) == {
        "id",
        "student_name",
        "registration_no",
        "room_no",
        "visit_time",
        "created_at",
        "acknowledged_at",
        "is_acknowledged",
        "visit_cancelled",
    }
    flattened = str(data)
    assert "Very private symptom description" not in flattened
    assert appointment.doctor.specialty not in flattened
    assert appointment.doctor.user.get_full_name() not in flattened


def test_directory_entry_has_no_contact_details(make_doctor):
    doctor = make_doctor()
    AvailabilitySlot.objects.create(
        doctor=doctor, day_of_week=2, start_time=time(9), end_time=time(13)
    )

    data = DoctorDirectorySerializer(doctor).data

    assert set(data) == {
        "id",
        "name",
        "specialty",
        "is_available_now",
        "on_duty_now",
        "availability_slots",
    }
    assert doctor.user.email not in str(data)
    assert data["availability_slots"][0]["day_name"] == "Wednesday"


def test_appointment_request_validation(make_doctor):
    doctor = make_doctor()
    future = (timezone.now() + timedelta(hours=1)).isoformat()
    past = (timezone.now() - timedelta(hours=1)).isoformat()

    ok = AppointmentRequestSerializer(
        data={"doctor_id": doctor.pk, "reason": "Persistent cough", "preferred_time": future}
    )
    assert ok.is_valid(), ok.errors

    bad = AppointmentRequestSerializer(
        data={"doctor_id": doctor.pk, "reason": "hi", "preferred_time": past}
    )
    assert not bad.is_valid()
    assert {"reason", "preferred_time"} <= set(bad.errors)


def test_appointment_rejects_unknown_doctor():
    serializer = AppointmentRequestSerializer(
        data={
            "doctor_id": 999999,
            "reason": "Persistent cough",
            "preferred_time": (timezone.now() + timedelta(hours=1)).isoformat(),
        }
    )
    assert not serializer.is_valid()
    assert "doctor_id" in serializer.errors


def test_client_cannot_set_appointment_outcome(make_doctor):
    serializer = AppointmentRequestSerializer(
        data={
            "doctor_id": make_doctor().pk,
            "reason": "Persistent cough",
            "preferred_time": (timezone.now() + timedelta(hours=1)).isoformat(),
            "status": "ACCEPTED",
            "doctor_response": "fine",
            "is_after_curfew": False,
        }
    )
    assert serializer.is_valid(), serializer.errors
    assert not {"status", "doctor_response", "is_after_curfew"} & set(serializer.validated_data)
