from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import GateSecurityProfile, Guardian, Hostel, StudentProfile, User, WardenProfile


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    ordering = ["email"]
    list_display = ["email", "first_name", "last_name", "role", "is_active", "is_staff"]
    list_filter = ["role", "is_active", "is_staff"]
    search_fields = ["email", "first_name", "last_name"]

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Personal info", {"fields": ("first_name", "last_name")}),
        ("Role", {"fields": ("role",)}),
        (
            "Permissions",
            {"fields": ("is_active", "is_staff", "is_superuser", "groups", "user_permissions")},
        ),
        ("Important dates", {"fields": ("last_login", "date_joined")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "first_name", "last_name", "role", "password1", "password2"),
            },
        ),
    )


@admin.register(Hostel)
class HostelAdmin(admin.ModelAdmin):
    list_display = ["name", "curfew_time"]


class GuardianInline(admin.TabularInline):
    model = Guardian
    extra = 0


@admin.register(StudentProfile)
class StudentProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "registration_no", "hostel", "room_no"]
    list_filter = ["hostel"]
    search_fields = ["registration_no", "user__email", "user__first_name", "user__last_name"]
    autocomplete_fields = ["user"]
    inlines = [GuardianInline]


@admin.register(WardenProfile)
class WardenProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "hostel", "is_on_duty"]
    list_filter = ["hostel", "is_on_duty"]
    autocomplete_fields = ["user"]


@admin.register(GateSecurityProfile)
class GateSecurityProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "gate_name"]
    autocomplete_fields = ["user"]
