from django.contrib import admin

from .models import AppointmentRequest, AvailabilitySlot, CurfewVisitAlert, DoctorProfile


class AvailabilitySlotInline(admin.TabularInline):
    model = AvailabilitySlot
    extra = 0


@admin.register(DoctorProfile)
class DoctorProfileAdmin(admin.ModelAdmin):
    list_display = ["user", "specialty", "is_available_now"]
    list_filter = ["is_available_now", "specialty"]
    autocomplete_fields = ["user"]
    inlines = [AvailabilitySlotInline]


@admin.register(AppointmentRequest)
class AppointmentRequestAdmin(admin.ModelAdmin):
    """
    Health privacy: administrators manage demo data but never see why a student
    asked for an appointment or what the doctor replied.
    """

    exclude = ["reason", "doctor_response"]
    list_display = ["id", "student", "doctor", "status", "is_after_curfew", "preferred_time"]
    list_filter = ["status", "is_after_curfew"]
    readonly_fields = ["created_at", "updated_at", "responded_at"]


@admin.register(CurfewVisitAlert)
class CurfewVisitAlertAdmin(admin.ModelAdmin):
    list_display = ["appointment", "warden", "created_at", "acknowledged_at"]
    readonly_fields = ["created_at"]
