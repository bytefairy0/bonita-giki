from datetime import timedelta

import pytest
from django.db import IntegrityError, transaction
from django.utils import timezone

from exits.models import ExitRequest, GatePass, GuardianConfirmation, MovementLog
from exits.tokens import new_guardian_link_token

pytestmark = pytest.mark.django_db


def test_new_request_defaults_to_waiting_for_warden(make_exit_request):
    request = make_exit_request()
    assert request.status == ExitRequest.Status.PENDING_WARDEN
    assert request.reviewed_by is None


def test_return_must_be_after_departure(make_exit_request):
    now = timezone.now()
    with pytest.raises(IntegrityError):
        make_exit_request(departure_time=now, expected_return_time=now - timedelta(minutes=1))


@pytest.mark.parametrize("status", [ExitRequest.Status.APPROVED, ExitRequest.Status.REJECTED])
def test_decision_requires_reviewer_and_time(make_exit_request, status):
    with pytest.raises(IntegrityError):
        make_exit_request(status=status)


def test_decision_with_reviewer_is_accepted(make_exit_request, make_warden):
    request = make_exit_request(
        status=ExitRequest.Status.APPROVED, reviewed_by=make_warden(), reviewed_at=timezone.now()
    )
    assert request.status == ExitRequest.Status.APPROVED


def test_unknown_status_is_rejected_by_database(make_exit_request):
    with pytest.raises(IntegrityError):
        make_exit_request(status="MAYBE")


def test_student_with_requests_cannot_be_deleted(make_exit_request):
    request = make_exit_request()
    from django.db.models import ProtectedError

    with pytest.raises(ProtectedError):
        request.student.delete()


# ---------------------------------------------------------------- gate passes


def test_one_pass_per_request(make_gate_pass):
    gate_pass = make_gate_pass()
    with pytest.raises(IntegrityError):
        make_gate_pass(exit_request=gate_pass.exit_request)


def test_pass_window_must_be_positive(make_gate_pass):
    now = timezone.now()
    with pytest.raises(IntegrityError):
        make_gate_pass(valid_from=now, valid_until=now)


def test_pass_tokens_and_short_codes_are_unique(make_gate_pass):
    first = make_gate_pass()
    with pytest.raises(IntegrityError), transaction.atomic():
        make_gate_pass(token=first.token)
    with pytest.raises(IntegrityError), transaction.atomic():
        make_gate_pass(short_code=first.short_code)


def test_new_pass_is_active(make_gate_pass):
    assert make_gate_pass().status == GatePass.Status.ACTIVE


# --------------------------------------------------------------- movements


def test_a_pass_records_one_exit_and_one_return(make_gate_pass, make_gate):
    gate_pass, guard = make_gate_pass(), make_gate()
    MovementLog.objects.create(
        gate_pass=gate_pass, direction="EXIT", method="SCAN", recorded_by=guard
    )
    MovementLog.objects.create(
        gate_pass=gate_pass, direction="RETURN", method="MANUAL", recorded_by=guard
    )
    assert gate_pass.movements.count() == 2


@pytest.mark.parametrize("direction", ["EXIT", "RETURN"])
def test_duplicate_movement_is_rejected_by_database(make_gate_pass, make_gate, direction):
    gate_pass, guard = make_gate_pass(), make_gate()
    MovementLog.objects.create(
        gate_pass=gate_pass, direction=direction, method="SCAN", recorded_by=guard
    )
    with pytest.raises(IntegrityError):
        MovementLog.objects.create(
            gate_pass=gate_pass, direction=direction, method="SCAN", recorded_by=guard
        )


def test_movement_direction_is_restricted(make_gate_pass, make_gate):
    with pytest.raises(IntegrityError):
        MovementLog.objects.create(
            gate_pass=make_gate_pass(), direction="SIDEWAYS", method="SCAN", recorded_by=make_gate()
        )


# ---------------------------------------------------- guardian confirmations


def _confirmation(request, **extra):
    _, token_hash = new_guardian_link_token()
    return GuardianConfirmation.objects.create(
        exit_request=request,
        guardian=request.student.guardians.first(),
        token_hash=token_hash,
        expires_at=extra.pop("expires_at", timezone.now() + timedelta(hours=24)),
        **extra,
    )


def test_only_one_pending_confirmation_per_request(make_exit_request):
    request = make_exit_request(
        status=ExitRequest.Status.PENDING_GUARDIAN, requires_guardian_confirmation=True
    )
    _confirmation(request)
    with pytest.raises(IntegrityError):
        _confirmation(request)


def test_new_link_allowed_after_previous_expired(make_exit_request):
    request = make_exit_request(requires_guardian_confirmation=True)
    _confirmation(request, status=GuardianConfirmation.Status.EXPIRED)
    assert _confirmation(request).status == GuardianConfirmation.Status.PENDING


def test_confirmation_response_requires_time(make_exit_request):
    with pytest.raises(IntegrityError):
        _confirmation(make_exit_request(), status=GuardianConfirmation.Status.CONFIRMED)


def test_confirmation_cannot_expire_before_creation(make_exit_request):
    with pytest.raises(IntegrityError):
        _confirmation(make_exit_request(), expires_at=timezone.now() - timedelta(minutes=1))


def test_only_token_hash_is_stored(make_exit_request):
    confirmation = _confirmation(make_exit_request())
    assert len(confirmation.token_hash) == 64
    assert all(c in "0123456789abcdef" for c in confirmation.token_hash)
