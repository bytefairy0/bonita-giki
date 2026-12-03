"""exits API routes. Contracts: docs/api/README.md ("Exit assistance contracts")."""

from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views
from .models import MovementDirection

app_name = "exits"

router = SimpleRouter()
router.register("exit-requests", views.ExitRequestViewSet, basename="exit-request")

urlpatterns = [
    path(
        "guardian-confirmations/<str:token>/",
        views.GuardianConfirmationView.as_view(),
        name="guardian-confirmation",
    ),
    path("gate-passes/verify/", views.GatePassVerifyView.as_view(), name="gate-pass-verify"),
    path("gate-passes/movements/", views.MovementListView.as_view(), name="movement-list"),
    path(
        "gate-passes/<str:short_code>/exit/",
        views.GatePassMovementView.as_view(direction=MovementDirection.EXIT),
        name="gate-pass-exit",
    ),
    path(
        "gate-passes/<str:short_code>/return/",
        views.GatePassMovementView.as_view(direction=MovementDirection.RETURN),
        name="gate-pass-return",
    ),
    *router.urls,
]
