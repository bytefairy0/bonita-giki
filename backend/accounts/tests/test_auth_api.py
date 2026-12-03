"""Authentication API (contracts in docs/api/README.md)."""

import pytest
from rest_framework.test import APIClient
from rest_framework.throttling import ScopedRateThrottle

from accounts.models import Role
from audit.models import AuditLog
from conftest import TEST_PASSWORD

pytestmark = pytest.mark.django_db

LOGIN, LOGOUT, ME, CSRF = (
    "/api/auth/login/",
    "/api/auth/logout/",
    "/api/auth/me/",
    "/api/auth/csrf/",
)


def csrf_client() -> APIClient:
    """A client that, like a browser, must present the CSRF token."""
    client = APIClient(enforce_csrf_checks=True)
    response = client.get(CSRF)
    assert response.status_code == 204
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    return client


def refresh_csrf(client: APIClient) -> None:
    """Django rotates the CSRF token at login; a browser picks the new cookie up automatically."""
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)


# ---------------------------------------------------------------- csrf


def test_csrf_endpoint_sets_readable_cookie():
    response = APIClient().get(CSRF)

    assert response.status_code == 204
    cookie = response.cookies["csrftoken"]
    assert cookie.value
    assert not cookie["httponly"]  # the SPA must be able to read it


# --------------------------------------------------------------- login


def test_login_success_returns_user_and_starts_session(make_student):
    student = make_student()
    client = csrf_client()

    response = client.post(
        LOGIN, {"email": student.user.email, "password": TEST_PASSWORD}, format="json"
    )

    assert response.status_code == 200
    body = response.json()
    assert body["email"] == student.user.email
    assert body["role"] == "STUDENT"
    assert body["profile"]["registration_no"] == student.registration_no
    assert "password" not in body
    session_cookie = response.cookies["sessionid"]
    assert session_cookie["httponly"]
    assert client.get(ME).status_code == 200


def test_login_email_is_case_insensitive(make_user):
    user = make_user(Role.WARDEN, email="Warden.Case@example.test")
    response = csrf_client().post(
        LOGIN, {"email": "WARDEN.CASE@EXAMPLE.TEST", "password": TEST_PASSWORD}, format="json"
    )
    assert response.status_code == 200
    assert response.json()["id"] == user.id


def test_login_replaces_a_planted_session_id(make_user):
    """Session fixation: a session id known before sign-in must not survive it."""
    from django.contrib.sessions.backends.db import SessionStore

    planted = SessionStore()
    planted["planted_by"] = "attacker"
    planted.create()
    user = make_user()
    client = csrf_client()
    client.cookies["sessionid"] = planted.session_key

    response = client.post(LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json")

    assert response.status_code == 200
    new_key = client.cookies["sessionid"].value
    assert new_key != planted.session_key
    assert not SessionStore().exists(planted.session_key)


@pytest.mark.parametrize(
    "credentials",
    [
        {"email": "known", "password": "wrong-password"},
        {"email": "nobody@example.test", "password": TEST_PASSWORD},
    ],
)
def test_bad_credentials_get_one_generic_error(make_user, credentials):
    user = make_user()
    if credentials["email"] == "known":
        credentials = {**credentials, "email": user.email}

    response = csrf_client().post(LOGIN, credentials, format="json")

    assert response.status_code == 400
    assert response.json() == {
        "error": {"code": "invalid_credentials", "message": "Email or password is incorrect."}
    }


def test_inactive_account_gets_the_same_generic_error(make_user):
    user = make_user(is_active=False)
    response = csrf_client().post(
        LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json"
    )
    assert response.status_code == 400
    assert response.json()["error"]["code"] == "invalid_credentials"


def test_malformed_login_lists_field_errors():
    response = csrf_client().post(LOGIN, {"email": "not-an-email"}, format="json")

    assert response.status_code == 400
    error = response.json()["error"]
    assert error["code"] == "invalid"
    assert {"email", "password"} <= set(error["fields"])


def test_login_without_csrf_token_is_rejected(make_user):
    user = make_user()
    client = APIClient(enforce_csrf_checks=True)

    response = client.post(LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json")

    assert response.status_code == 403
    assert client.get(ME).json() is None  # still a visitor


def test_login_is_rate_limited(make_user, monkeypatch):
    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES", {"login": "3/min"})
    user = make_user()
    client = csrf_client()

    codes = [
        client.post(LOGIN, {"email": user.email, "password": "wrong"}, format="json").status_code
        for _ in range(4)
    ]

    assert codes == [400, 400, 400, 429]
    assert (
        client.post(LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json").json()[
            "error"
        ]["code"]
        == "throttled"
    )


def test_successful_login_is_audited(make_user):
    user = make_user(Role.DOCTOR)
    csrf_client().post(LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json")

    entry = AuditLog.objects.get(action="auth.login")
    assert entry.actor == user


# -------------------------------------------------------------- logout


def test_logout_ends_the_session(make_user):
    user = make_user()
    client = csrf_client()
    client.post(LOGIN, {"email": user.email, "password": TEST_PASSWORD}, format="json")
    refresh_csrf(client)

    response = client.post(LOGOUT)

    assert response.status_code == 204
    assert client.get(ME).json() is None  # session ended
    assert AuditLog.objects.filter(action="auth.logout", actor=user).exists()


def test_logout_requires_csrf_token(make_user):
    user = make_user()
    client = APIClient(enforce_csrf_checks=True)
    client.force_login(user)

    assert client.post(LOGOUT).status_code == 403
    assert client.get(ME).json()["id"] == user.pk  # still signed in


def test_logout_when_signed_out_is_rejected():
    response = APIClient().post(LOGOUT)
    assert response.status_code == 403
    assert response.json()["error"]["code"] == "not_authenticated"


# ------------------------------------------------------------------ me


def test_me_for_a_visitor_is_null_not_an_error():
    response = APIClient().get(ME)
    assert response.status_code == 200
    assert response.json() is None


def _me(user):
    client = APIClient()
    client.force_login(user)
    return client.get(ME).json()


def test_me_profile_for_each_role(make_student, make_warden, make_gate, make_doctor, make_user):
    assert set(_me(make_student().user)["profile"]) == {"registration_no", "room_no", "hostel"}
    assert set(_me(make_warden().user)["profile"]) == {"hostel", "is_on_duty"}
    assert _me(make_gate().user)["profile"] == {"gate_name": "Test gate"}
    assert set(_me(make_doctor().user)["profile"]) == {"specialty", "is_available_now"}
    assert _me(make_user(Role.ADMIN))["profile"] is None


def test_me_returns_only_the_callers_own_data(make_student):
    me, other = make_student(), make_student()
    body = _me(me.user)

    assert body["id"] == me.user.id
    assert other.user.email not in str(body)
    assert other.registration_no not in str(body)


def test_rate_limit_cannot_be_dodged_with_a_spoofed_forwarded_for(make_user, monkeypatch):
    """Clients choose X-Forwarded-For themselves; only a trusted proxy may set it."""
    monkeypatch.setattr(ScopedRateThrottle, "THROTTLE_RATES", {"login": "3/min"})
    user = make_user()
    client = csrf_client()

    codes = [
        client.post(
            LOGIN,
            {"email": user.email, "password": "wrong"},
            format="json",
            HTTP_X_FORWARDED_FOR=f"203.0.113.{attempt}",
        ).status_code
        for attempt in range(4)
    ]

    assert codes == [400, 400, 400, 429]
