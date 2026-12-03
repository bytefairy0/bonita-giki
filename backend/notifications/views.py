"""
In-app notifications and the emergency notice. Contracts: docs/api/README.md
("Supporting features contracts"). Notifications are simulated in-app messages
(risk R11): nothing is sent by SMS or real email.
"""

from django.db import transaction
from django.utils import timezone
from rest_framework import mixins, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from audit.services import record_action
from core.permissions import IsAdminRole

from .models import EmergencyNotice, Notification
from .serializers import (
    EmergencyNoticeInputSerializer,
    EmergencyNoticeSerializer,
    NotificationSerializer,
)


class NotificationViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """Each user sees only their own notifications, newest first."""

    serializer_class = NotificationSerializer

    def get_queryset(self):
        queryset = Notification.objects.filter(recipient=self.request.user)
        if self.request.query_params.get("unread") == "true":
            queryset = queryset.filter(read_at__isnull=True)
        return queryset

    @action(detail=True, methods=["post"])
    def read(self, request, pk=None):
        notification = self.get_object()  # 404 for someone else's
        if notification.read_at is None:
            notification.read_at = timezone.now()
            notification.save(update_fields=["read_at"])
        return Response(self.get_serializer(notification).data)

    @action(detail=False, methods=["post"], url_path="read-all")
    def read_all(self, request):
        updated = Notification.objects.filter(recipient=request.user, read_at__isnull=True).update(
            read_at=timezone.now()
        )
        return Response({"marked_read": updated})

    @action(detail=False, methods=["get"], url_path="unread-count")
    def unread_count(self, request):
        count = Notification.objects.filter(recipient=request.user, read_at__isnull=True).count()
        return Response({"unread": count})


class EmergencyNoticeView(APIView):
    """
    GET: the current notice, readable by anyone (it is public safety guidance
    and also shown on the landing page). PUT: administrators replace it.
    """

    def get_permissions(self):
        return [AllowAny()] if self.request.method == "GET" else [IsAdminRole()]

    def get(self, request):
        notice = EmergencyNotice.objects.filter(is_active=True).first()
        return Response(EmergencyNoticeSerializer(notice).data if notice else None)

    def put(self, request):
        data = EmergencyNoticeInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        with transaction.atomic():
            EmergencyNotice.objects.filter(is_active=True).update(is_active=False)
            notice = EmergencyNotice.objects.create(created_by=request.user, **data.validated_data)
            record_action(request.user, "emergency_notice.updated", notice)
        return Response(EmergencyNoticeSerializer(notice).data)
