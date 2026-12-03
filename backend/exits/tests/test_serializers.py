from datetime import timedelta

import pytest
from django.utils import timezone

from exits.serializers import ExitRequestSerializer, GatePassSerializer
from exits.tokens import read_qr_payload

pytestmark = pytest.mark.django_db


def _payload(**overrides):
    departure = timezone.now() + timedelta(hours=2)
    data = {
        "reason": "Groceries",
        "destination": "Topi bazaar",
        "departure_time": departure.isoformat(),
        "expected_return_time": (departure + timedelta(hours=3)).isoformat(),
    }
    data.update(overrides)
    return data


def test_valid_exit_request_payload():
    serializer = ExitRequestSerializer(data=_payload())
    assert serializer.is_valid(), serializer.errors


def test_departure_in_the_past_is_rejected():
    past = timezone.now() - timedelta(hours=1)
    serializer = ExitRequestSerializer(
        data=_payload(
            departure_time=past.isoformat(), expected_return_time=timezone.now().isoformat()
        )
    )
    assert not serializer.is_valid()
    assert "departure_time" in serializer.errors


def test_return_before_departure_is_rejected():
    departure = timezone.now() + timedelta(hours=2)
    serializer = ExitRequestSerializer(
        data=_payload(
            departure_time=departure.isoformat(),
            expected_return_time=(departure - timedelta(minutes=1)).isoformat(),
        )
    )
    assert not serializer.is_valid()
    assert "expected_return_time" in serializer.errors


@pytest.mark.parametrize("field", ["reason", "destination"])
def test_blank_text_fields_are_rejected(field):
    serializer = ExitRequestSerializer(data=_payload(**{field: "   "}))
    assert not serializer.is_valid()
    assert field in serializer.errors


def test_client_cannot_set_status_or_decision_fields():
    serializer = ExitRequestSerializer(
        data=_payload(
            status="APPROVED", warden_remarks="self-approved", requires_guardian_confirmation=False
        )
    )
    assert serializer.is_valid(), serializer.errors
    for field in ("status", "warden_remarks", "requires_guardian_confirmation"):
        assert field not in serializer.validated_data


def test_gate_pass_serializer_exposes_signed_payload_only(make_gate_pass):
    gate_pass = make_gate_pass()
    data = GatePassSerializer(gate_pass).data

    assert set(data) == {
        "short_code",
        "qr_payload",
        "valid_from",
        "valid_until",
        "status",
        "status_label",
    }
    assert read_qr_payload(data["qr_payload"]) == gate_pass.token
    student = gate_pass.exit_request.student
    for private in (student.registration_no, student.user.email, student.room_no):
        assert private not in data["qr_payload"]
