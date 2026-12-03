"""Phase 7: in-app notifications and the emergency notice."""

import pytest

from accounts.models import Role
from audit.models import AuditLog
from notifications.models import EmergencyNotice, Notification

pytestmark = pytest.mark.django_db


@pytest.fixture
def note(make_user):
    def _make(user, **extra):
        return Notification.objects.create(
            recipient=user,
            kind="SYSTEM",
            title=extra.pop("title", "Hello"),
            message="Test",
            **extra,
        )

    return _make


def test_users_see_only_their_own_notifications(login, make_user, note):
    me, other = make_user(), make_user(Role.WARDEN)
    mine = note(me)
    note(other, title="Not yours")
    rows = login(me).get("/api/notifications/").data["results"]
    assert [r["id"] for r in rows] == [mine.pk]
    assert rows[0]["is_read"] is False


def test_unread_count_filter_and_mark_read(login, make_user, note):
    me = make_user()
    first, second = note(me), note(me)
    client = login(me)
    assert client.get("/api/notifications/unread-count/").data == {"unread": 2}

    response = client.post(f"/api/notifications/{first.pk}/read/")
    assert response.status_code == 200
    assert response.data["is_read"] is True
    unread = client.get("/api/notifications/", {"unread": "true"}).data["results"]
    assert [r["id"] for r in unread] == [second.pk]

    assert client.post("/api/notifications/read-all/").data == {"marked_read": 1}
    assert client.get("/api/notifications/unread-count/").data == {"unread": 0}


def test_cannot_mark_someone_elses_notification(login, make_user, note):
    theirs = note(make_user())
    response = login(make_user()).post(f"/api/notifications/{theirs.pk}/read/")
    assert response.status_code == 404
    theirs.refresh_from_db()
    assert theirs.read_at is None


def test_notifications_need_sign_in(api_client):
    assert api_client.get("/api/notifications/").status_code == 403
    assert api_client.get("/api/notifications/unread-count/").status_code == 403


def test_emergency_notice_is_public(api_client, make_user):
    assert api_client.get("/api/emergency-notice/").data is None
    EmergencyNotice.objects.create(title="Call the MC", body="Go straight to the Medical Center.")
    response = api_client.get("/api/emergency-notice/")
    assert response.status_code == 200
    assert response.data["title"] == "Call the MC"


def test_admin_replaces_the_notice(login, make_user):
    admin = make_user(Role.ADMIN)
    EmergencyNotice.objects.create(title="Old notice", body="Old body text for the notice.")
    response = login(admin).put(
        "/api/emergency-notice/",
        {
            "title": "  Ambulance: ext. 2222 ",
            "body": "Call extension 2222 or go to the MC immediately.",
        },
        format="json",
    )
    assert response.status_code == 200
    assert response.data["title"] == "Ambulance: ext. 2222"
    assert EmergencyNotice.objects.filter(is_active=True).count() == 1
    assert AuditLog.objects.filter(action="emergency_notice.updated", actor=admin).exists()


def test_notice_validation(login, make_user):
    response = login(make_user(Role.ADMIN)).put(
        "/api/emergency-notice/", {"title": "Hi", "body": "Too short"}, format="json"
    )
    assert response.status_code == 400
    assert {"title"} <= set(response.data["error"]["fields"])


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.GATE_SECURITY, Role.DOCTOR])
def test_only_admins_change_the_notice(login, make_user, role):
    response = login(make_user(role)).put(
        "/api/emergency-notice/",
        {"title": "Hacked notice", "body": "Somebody else changed this notice."},
        format="json",
    )
    assert response.status_code == 403
    assert not EmergencyNotice.objects.exists()


def test_anonymous_cannot_change_the_notice(api_client):
    response = api_client.put(
        "/api/emergency-notice/", {"title": "Hacked", "body": "x" * 30}, format="json"
    )
    assert response.status_code == 403
