"""healthcare API routes. Contracts: docs/api/README.md ("Healthcare contracts")."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

app_name = "healthcare"

router = SimpleRouter()
router.register("doctors", views.DoctorDirectoryViewSet, basename="doctor")
router.register("appointments", views.AppointmentViewSet, basename="appointment")

urlpatterns = [
    # Listed before the router so "me" is not read as a doctor id.
    path("doctors/me/", views.MyDoctorProfileView.as_view(), name="doctor-me"),
    path(
        "doctors/me/availability/", views.MyAvailabilityView.as_view(), name="doctor-availability"
    ),
    path("curfew-alerts/", views.CurfewAlertListView.as_view(), name="curfew-alert-list"),
    path(
        "curfew-alerts/<int:pk>/acknowledge/",
        views.CurfewAlertAcknowledgeView.as_view(),
        name="curfew-alert-acknowledge",
    ),
    *router.urls,
]
