import pytest
from django.core.management import CommandError, call_command
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import override_settings

from accounts.models import User
from exits.models import ExitRequest, GatePass, MovementLog
from healthcare.models import AppointmentRequest, CurfewVisitAlert

pytestmark = pytest.mark.django_db

DEMO_PASSWORD = "Seed-demo-pass-2026"


@pytest.fixture
def demo_password(monkeypatch):
    monkeypatch.setenv("DEMO_USER_PASSWORD", DEMO_PASSWORD)


@override_settings(DEBUG=True)
def test_seed_creates_every_role_and_state(demo_password):
    call_command("seed_demo", stdout=open("/dev/null", "w"))

    demo = User.objects.filter(email__endswith="@demo.bonita.test")
    assert set(demo.values_list("role", flat=True)) == {
        "STUDENT",
        "WARDEN",
        "GATE_SECURITY",
        "DOCTOR",
        "ADMIN",
    }
    assert {s for s in ExitRequest.objects.values_list("status", flat=True)} >= {
        "PENDING_GUARDIAN",
        "PENDING_WARDEN",
        "APPROVED",
        "REJECTED",
        "COMPLETED",
    }
    assert set(GatePass.objects.values_list("status", flat=True)) >= {
        "ACTIVE",
        "EXITED",
        "RETURNED",
        "EXPIRED",
    }
    assert set(AppointmentRequest.objects.values_list("status", flat=True)) >= {
        "REQUESTED",
        "ACCEPTED",
        "DEFERRED",
        "REDIRECTED",
    }
    assert CurfewVisitAlert.objects.count() == 1
    assert MovementLog.objects.count() == 3
    assert all(u.check_password(DEMO_PASSWORD) for u in demo)


@override_settings(DEBUG=True)
def test_seed_refuses_to_duplicate_and_resets_cleanly(demo_password):
    devnull = open("/dev/null", "w")
    call_command("seed_demo", stdout=devnull)
    counts = (User.objects.count(), ExitRequest.objects.count())

    with pytest.raises(CommandError, match="already exists"):
        call_command("seed_demo", stdout=devnull)

    call_command("seed_demo", "--reset", stdout=devnull)
    assert (User.objects.count(), ExitRequest.objects.count()) == counts


@override_settings(DEBUG=False)
def test_seed_refuses_when_debug_is_off(demo_password):
    with pytest.raises(CommandError, match="DEBUG=False"):
        call_command("seed_demo")


@override_settings(DEBUG=True)
def test_seed_requires_a_strong_password(monkeypatch):
    monkeypatch.setenv("DEMO_USER_PASSWORD", "123")
    with pytest.raises(CommandError, match="too weak"):
        call_command("seed_demo")


@pytest.mark.django_db(transaction=True)
def test_all_migrations_reverse_and_reapply():
    """Every local app's migrations (including the audit trigger) roll back and re-apply."""
    local_apps = ["notifications", "healthcare", "exits", "audit"]
    latest = [MigrationExecutor(connection).loader.graph.leaf_nodes(app)[0] for app in local_apps]

    def table_names():
        with connection.cursor() as cursor:
            return set(connection.introspection.table_names(cursor))

    try:
        MigrationExecutor(connection).migrate([(app, None) for app in local_apps])
        assert (
            not {"exits_gatepass", "audit_auditlog", "healthcare_appointmentrequest"}
            & table_names()
        )
    finally:
        # Always restore the schema so later tests run against the real database.
        MigrationExecutor(connection).migrate(latest)

    assert {"exits_gatepass", "audit_auditlog", "healthcare_appointmentrequest"} <= table_names()
    with connection.cursor() as cursor:
        cursor.execute("SELECT 1 FROM pg_trigger WHERE tgname = 'audit_auditlog_append_only'")
        assert cursor.fetchone() is not None
