import pytest
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response
from rest_framework.test import APIRequestFactory, force_authenticate

from accounts.models import Role
from core.permissions import (
    IsAdminRole,
    IsDoctor,
    IsGateSecurity,
    IsStudent,
    IsWarden,
    role_required,
)

pytestmark = pytest.mark.django_db

ROLE_PERMISSIONS = {
    Role.STUDENT: IsStudent,
    Role.WARDEN: IsWarden,
    Role.GATE_SECURITY: IsGateSecurity,
    Role.DOCTOR: IsDoctor,
    Role.ADMIN: IsAdminRole,
}


def _call(permission, user=None):
    @api_view(["GET"])
    @permission_classes([permission])
    def view(request):
        return Response({"ok": True})

    request = APIRequestFactory().get("/api/test/")
    if user is not None:
        force_authenticate(request, user=user)
    return view(request)


@pytest.mark.parametrize("endpoint_role", list(ROLE_PERMISSIONS))
@pytest.mark.parametrize("user_role", list(ROLE_PERMISSIONS))
def test_each_role_reaches_only_its_own_endpoints(make_user, endpoint_role, user_role):
    response = _call(ROLE_PERMISSIONS[endpoint_role], make_user(user_role))

    expected = 200 if endpoint_role == user_role else 403
    assert response.status_code == expected


@pytest.mark.parametrize("permission", list(ROLE_PERMISSIONS.values()))
def test_anonymous_requests_are_rejected(permission):
    response = _call(permission)
    assert response.status_code == 403
    assert response.data["error"]["code"] == "not_authenticated"


def test_inactive_user_is_rejected(make_user):
    user = make_user(Role.STUDENT, is_active=False)
    assert _call(IsStudent, user).status_code == 403


def test_admin_role_is_not_a_superuser_shortcut(make_user):
    admin = make_user(Role.ADMIN, is_staff=True, is_superuser=True)
    assert _call(IsStudent, admin).status_code == 403
    assert _call(IsDoctor, admin).status_code == 403


def test_combined_roles(make_user):
    warden_or_admin = role_required(Role.WARDEN, Role.ADMIN)
    assert _call(warden_or_admin, make_user(Role.WARDEN)).status_code == 200
    assert _call(warden_or_admin, make_user(Role.ADMIN)).status_code == 200
    assert _call(warden_or_admin, make_user(Role.STUDENT)).status_code == 403


def test_unknown_role_is_a_programming_error():
    with pytest.raises(ValueError):
        role_required("PARENT")
