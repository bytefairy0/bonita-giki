import pytest
from django.db import DatabaseError, transaction

from accounts.models import Role
from audit.models import AuditLog
from audit.services import record_action

pytestmark = pytest.mark.django_db


def test_record_action_stores_target_reference(make_exit_request, make_user):
    actor = make_user(Role.WARDEN)
    request = make_exit_request()

    entry = record_action(actor, "exit_request.approved", request, hostel="Test")

    assert entry.actor == actor
    assert entry.target_type == "exits.exitrequest"
    assert entry.target_id == str(request.pk)
    assert entry.metadata == {"hostel": "Test"}


def test_sensitive_metadata_is_refused(make_appointment, make_user):
    with pytest.raises(ValueError):
        record_action(
            make_user(Role.DOCTOR), "appointment.accepted", make_appointment(), reason="x"
        )
    assert not AuditLog.objects.exists()


def test_anonymous_actor_is_recorded_as_system(make_exit_request):
    from django.contrib.auth.models import AnonymousUser

    entry = record_action(AnonymousUser(), "guardian.confirmed", make_exit_request())
    assert entry.actor is None


def test_entries_cannot_be_modified_through_the_model(make_exit_request, make_user):
    entry = record_action(make_user(), "x.y", make_exit_request())
    entry.action = "changed"
    with pytest.raises(PermissionError):
        entry.save()
    with pytest.raises(PermissionError):
        entry.delete()


def test_database_blocks_bulk_update_and_delete(make_exit_request, make_user):
    record_action(make_user(), "x.y", make_exit_request())

    with pytest.raises(DatabaseError), transaction.atomic():
        AuditLog.objects.update(action="tampered")
    with pytest.raises(DatabaseError), transaction.atomic():
        AuditLog.objects.all().delete()

    assert AuditLog.objects.get().action == "x.y"


def test_deleting_a_user_keeps_their_audit_entries(make_exit_request, make_user):
    actor = make_user(Role.ADMIN)
    entry = record_action(actor, "x.y", make_exit_request())

    actor.delete()

    entry.refresh_from_db()
    assert entry.actor is None
    assert entry.action == "x.y"
