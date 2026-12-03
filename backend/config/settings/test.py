"""
Test settings.

Tests run against PostgreSQL (not SQLite) so that constraints and row locking
(select_for_update) behave exactly as in development. Django creates and drops
a separate test database automatically ("test_<POSTGRES_DB>").
"""

from .base import *  # noqa: F401,F403

DEBUG = False

# Fast hashing keeps the test suite quick; never use this outside tests.
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]

EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
