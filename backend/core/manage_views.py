"""
Administrator endpoints (role ADMIN only). Contracts: docs/api/README.md.

Statistics are counts only: no names, reasons or medical details. Viewing the
audit log is itself recorded, so administrator access is accountable.
"""

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import serializers
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.models import Role, User
from audit.models import AuditLog
from audit.services import record_action
from core.permissions import IsAdminRole
from exits.models import ExitRequest, ExitStatus, GatePass, PassStatus
from healthcare.models import AppointmentRequest, AppointmentStatus, CurfewVisitAlert


def _counts(queryset, field: str, choices) -> dict[str, int]:
    found = dict(queryset.values_list(field).annotate(n=Count("pk")))
    return {value: found.get(value, 0) for value in choices}


class StatsView(APIView):
    permission_classes = [IsAdminRole]

    def get(self, request):
        now = timezone.now()
        day_ago = now - timedelta(hours=24)
        active_users = User.objects.filter(is_active=True)
        return Response(
            {
                "generated_at": now,
                "users_by_role": _counts(active_users, "role", Role.values),
                "exit_requests_by_status": _counts(
                    ExitRequest.objects.all(), "status", ExitStatus.values
                ),
                "students_out_now": GatePass.objects.filter(status=PassStatus.EXITED).count(),
                "students_overdue": GatePass.objects.filter(
                    status=PassStatus.EXITED, exit_request__expected_return_time__lt=now
                ).count(),
                "appointments_by_status": _counts(
                    AppointmentRequest.objects.all(), "status", AppointmentStatus.values
                ),
                "curfew_alerts_open": CurfewVisitAlert.objects.filter(
                    acknowledged_at__isnull=True
                ).count(),
                "audit_events_last_24h": AuditLog.objects.filter(created_at__gte=day_ago).count(),
            }
        )


class AuditLogSerializer(serializers.ModelSerializer):
    actor = serializers.SerializerMethodField()

    class Meta:
        model = AuditLog
        fields = ["id", "created_at", "actor", "action", "target_type", "target_id", "metadata"]
        read_only_fields = fields

    def get_actor(self, entry: AuditLog) -> dict | None:
        if entry.actor is None:
            return None
        return {"id": entry.actor_id, "email": entry.actor.email, "role": entry.actor.role}


class AuditLogListView(ListAPIView):
    permission_classes = [IsAdminRole]
    serializer_class = AuditLogSerializer

    def get_queryset(self):
        queryset = AuditLog.objects.select_related("actor")
        params = self.request.query_params
        action = params.get("action", "").strip()
        if action:
            # "exit_request" matches every exit_request.* action.
            queryset = queryset.filter(Q(action=action) | Q(action__startswith=f"{action}."))
        actor = params.get("actor", "").strip()
        if actor:
            queryset = queryset.filter(actor__email__icontains=actor)
        return queryset

    def list(self, request, *args, **kwargs):
        response = super().list(request, *args, **kwargs)
        params = request.query_params
        # Prefixed keys: "action" would clash with record_action's own argument.
        filters = {f"filter_{k}": params[k] for k in ("action", "actor", "page") if params.get(k)}
        record_action(request.user, "audit_log.viewed", request.user, **filters)
        return response
