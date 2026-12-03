"""Administrator API (role ADMIN). Mounted at /api/manage/."""

from django.urls import path

from . import manage_views

app_name = "manage"

urlpatterns = [
    path("stats/", manage_views.StatsView.as_view(), name="stats"),
    path("audit-log/", manage_views.AuditLogListView.as_view(), name="audit-log"),
]
