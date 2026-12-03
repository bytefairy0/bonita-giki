"""notifications API routes. Contracts: docs/api/README.md ("Supporting features contracts")."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

app_name = "notifications"

router = SimpleRouter()
router.register("notifications", views.NotificationViewSet, basename="notification")

urlpatterns = [
    path("emergency-notice/", views.EmergencyNoticeView.as_view(), name="emergency-notice"),
    *router.urls,
]
