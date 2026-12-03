"""Django admin site configuration shared by all apps."""

from django.contrib import admin

from accounts.models import Role


def _admin_role_only(request) -> bool:
    """Only active staff accounts with the ADMIN role may open the admin site."""
    user = request.user
    return bool(user.is_active and user.is_staff and getattr(user, "role", None) == Role.ADMIN)


admin.site.has_permission = _admin_role_only
admin.site.site_header = "Bonita GIKI administration"
admin.site.site_title = "Bonita GIKI admin"
admin.site.index_title = "Demo data management"
