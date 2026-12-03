import pytest
from django.test import Client

from accounts.models import Role

pytestmark = pytest.mark.django_db


def _login(make_user, role, **extra):
    user = make_user(role, **extra)
    client = Client()
    client.force_login(user)
    return client


def test_admin_role_staff_can_open_admin(make_user):
    client = _login(make_user, Role.ADMIN, is_staff=True, is_superuser=True)
    assert client.get("/admin/").status_code == 200


@pytest.mark.parametrize("role", [Role.STUDENT, Role.WARDEN, Role.DOCTOR, Role.GATE_SECURITY])
def test_staff_flag_alone_does_not_grant_admin(make_user, role):
    client = _login(make_user, role, is_staff=True, is_superuser=True)
    response = client.get("/admin/")
    assert response.status_code == 302
    assert "/admin/login/" in response["Location"]


def test_admin_cannot_read_appointment_reasons(make_user, make_appointment):
    appointment = make_appointment(reason="Highly private reason text")
    client = _login(make_user, Role.ADMIN, is_staff=True, is_superuser=True)

    change_page = client.get(f"/admin/healthcare/appointmentrequest/{appointment.pk}/change/")
    list_page = client.get("/admin/healthcare/appointmentrequest/")

    assert change_page.status_code == 200
    assert b"Highly private reason text" not in change_page.content
    assert b"Highly private reason text" not in list_page.content


def test_gate_pass_token_is_not_shown_in_admin(make_user, make_gate_pass):
    gate_pass = make_gate_pass()
    client = _login(make_user, Role.ADMIN, is_staff=True, is_superuser=True)

    page = client.get(f"/admin/exits/gatepass/{gate_pass.pk}/change/")

    assert page.status_code == 200
    assert gate_pass.token.encode() not in page.content


def test_audit_log_is_read_only_in_admin(make_user):
    client = _login(make_user, Role.ADMIN, is_staff=True, is_superuser=True)
    assert client.get("/admin/audit/auditlog/").status_code == 200
    assert client.get("/admin/audit/auditlog/add/").status_code == 403
