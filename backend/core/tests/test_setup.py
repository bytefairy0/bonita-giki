"""Phase 1 smoke tests: project configuration, database connection, API basics."""

import pytest
from django.core.management import call_command
from django.db import connection
from rest_framework.test import APIClient


def test_django_system_check_passes():
    # Raises SystemCheckError if any check fails.
    call_command("check", fail_level="WARNING")


@pytest.mark.django_db
def test_database_is_postgresql_and_reachable():
    assert connection.vendor == "postgresql"
    with connection.cursor() as cursor:
        cursor.execute("SELECT version()")
        (version,) = cursor.fetchone()
    assert version.startswith("PostgreSQL")


@pytest.mark.django_db
def test_no_missing_migrations():
    # Fails if a model was changed without creating a migration.
    call_command("makemigrations", "--check", "--dry-run", verbosity=0)


@pytest.mark.django_db
def test_health_endpoint_is_public_and_reports_database():
    response = APIClient().get("/api/health/")

    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok"}


@pytest.mark.django_db
def test_unknown_protected_endpoint_style_error_format():
    # The default permission is IsAuthenticated; an anonymous request to any
    # DRF view must be rejected with the project's consistent error format.
    from rest_framework.decorators import api_view
    from rest_framework.test import APIRequestFactory

    @api_view(["GET"])
    def protected(request):  # pragma: no cover - never reached anonymously
        return None

    request = APIRequestFactory().get("/api/anything/")
    response = protected(request)
    response.render()

    assert response.status_code == 403
    body = response.data
    assert body["error"]["code"] == "not_authenticated"
    assert "message" in body["error"]
