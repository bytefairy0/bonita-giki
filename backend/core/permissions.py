"""
Role-based permission classes for DRF views.

These are the real security boundary (frontend role checks are UX only).
Usage:

    class ExitDecisionView(APIView):
        permission_classes = [IsWarden]

Role checks answer "may this kind of user call this endpoint at all?".
Row-level rules ("only your own requests", "only your hostel") are enforced
by filtering each view's queryset to the caller, and are tested per endpoint.

ADMIN is not a superuser shortcut: an admin can only reach endpoints that
list Role.ADMIN explicitly.
"""

from rest_framework.permissions import BasePermission

from accounts.models import Role


class HasRole(BasePermission):
    """Allow authenticated, active users whose role is in `allowed_roles`."""

    allowed_roles: frozenset[str] = frozenset()
    message = "You do not have permission to perform this action."

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(
            user and user.is_authenticated and user.is_active and user.role in self.allowed_roles
        )


def role_required(*roles: str) -> type[HasRole]:
    """Build a permission class for any combination of roles."""
    unknown = set(roles) - set(Role.values)
    if unknown:
        raise ValueError(f"Unknown role(s): {sorted(unknown)}")
    name = "Is" + "Or".join(role.title().replace("_", "") for role in roles)
    return type(name, (HasRole,), {"allowed_roles": frozenset(roles)})


IsStudent = role_required(Role.STUDENT)
IsWarden = role_required(Role.WARDEN)
IsGateSecurity = role_required(Role.GATE_SECURITY)
IsDoctor = role_required(Role.DOCTOR)
IsAdminRole = role_required(Role.ADMIN)
