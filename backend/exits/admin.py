from django.contrib import admin

from .models import ExitRequest, GatePass, GuardianConfirmation, MovementLog


@admin.register(ExitRequest)
class ExitRequestAdmin(admin.ModelAdmin):
    list_display = ["id", "student", "destination", "departure_time", "status", "reviewed_by"]
    list_filter = ["status", "requires_guardian_confirmation"]
    search_fields = ["destination", "student__registration_no"]
    readonly_fields = ["created_at", "updated_at", "reviewed_at"]


@admin.register(GuardianConfirmation)
class GuardianConfirmationAdmin(admin.ModelAdmin):
    list_display = ["exit_request", "guardian", "status", "expires_at", "responded_at"]
    list_filter = ["status"]
    exclude = ["token_hash"]


@admin.register(GatePass)
class GatePassAdmin(admin.ModelAdmin):
    list_display = ["short_code", "exit_request", "status", "valid_from", "valid_until"]
    list_filter = ["status"]
    # The token is the secret inside the QR code; it is never displayed here.
    exclude = ["token"]
    readonly_fields = ["short_code", "created_at"]


@admin.register(MovementLog)
class MovementLogAdmin(admin.ModelAdmin):
    list_display = ["gate_pass", "direction", "method", "recorded_by", "recorded_at"]
    list_filter = ["direction", "method"]

    def has_change_permission(self, request, obj=None):
        return False
