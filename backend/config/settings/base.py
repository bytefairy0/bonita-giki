"""
Base settings shared by every environment.

Environment-specific values come from environment variables (loaded from
backend/.env when present). See backend/.env.example for the full list.
"""

from pathlib import Path

import environ

BASE_DIR = Path(__file__).resolve().parent.parent.parent

env = environ.Env()
environ.Env.read_env(BASE_DIR / ".env")

SECRET_KEY = env("DJANGO_SECRET_KEY")
DEBUG = env.bool("DJANGO_DEBUG", default=False)
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS", default=["localhost", "127.0.0.1"])

DJANGO_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]

THIRD_PARTY_APPS = [
    "rest_framework",
    "django_filters",
    "corsheaders",
]

LOCAL_APPS = [
    "core",
    "accounts",
    "exits",
    "healthcare",
    "notifications",
    "audit",
]

INSTALLED_APPS = DJANGO_APPS + THIRD_PARTY_APPS + LOCAL_APPS

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

# ---------------------------------------------------------------------------
# Database: PostgreSQL only (decision D1). Same variables feed docker-compose.
# ---------------------------------------------------------------------------
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": env("POSTGRES_DB"),
        "USER": env("POSTGRES_USER"),
        "PASSWORD": env("POSTGRES_PASSWORD"),
        "HOST": env("POSTGRES_HOST", default="127.0.0.1"),
        "PORT": env.int("POSTGRES_PORT", default=5432),
        "CONN_MAX_AGE": env.int("POSTGRES_CONN_MAX_AGE", default=60),
    }
}

# ---------------------------------------------------------------------------
# Authentication
# ---------------------------------------------------------------------------
AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

# Session + CSRF cookie auth (decision D3). The SPA reads the CSRF cookie and
# sends it back in the X-CSRFToken header, so it must not be HttpOnly.
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_AGE = 60 * 60 * 12  # 12 hours
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS", default=[])

# Only needed if the frontend is ever served from a different origin.
CORS_ALLOWED_ORIGINS = env.list("DJANGO_CORS_ALLOWED_ORIGINS", default=[])
CORS_ALLOW_CREDENTIALS = True

# ---------------------------------------------------------------------------
# Django REST Framework
# ---------------------------------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    # Secure by default: every endpoint requires login unless it opts out.
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
    ],
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 20,
    "EXCEPTION_HANDLER": "core.exceptions.api_exception_handler",
    # How many reverse proxies sit in front of Django. Rate limits identify
    # clients by IP; with 0, a client-sent X-Forwarded-For is ignored, so it
    # cannot be forged to dodge the login limit. Production sets 1 (nginx).
    "NUM_PROXIES": env.int("DJANGO_NUM_PROXIES", default=0),
    # Only views that opt in (throttle_scope) are rate-limited.
    "DEFAULT_THROTTLE_RATES": {
        "login": env("DJANGO_LOGIN_RATE", default="10/min"),
        "guardian_link": "30/min",
        "gate": "120/min",
        "appointments": "20/hour",
    },
}

# ---------------------------------------------------------------------------
# Internationalisation / time (curfew logic depends on local time)
# ---------------------------------------------------------------------------
LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Karachi"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Notifications are simulated (risk R11): emails are printed to the console.
EMAIL_BACKEND = env(
    "DJANGO_EMAIL_BACKEND", default="django.core.mail.backends.console.EmailBackend"
)

# Base URL of the React app, used in (simulated) emails that link back to it.
FRONTEND_BASE_URL = env("FRONTEND_BASE_URL", default="http://localhost:5173")

# ---------------------------------------------------------------------------
# Digital exit assistance (decision D4: configurable guardian rule)
# ---------------------------------------------------------------------------
EXITS = {
    # Guardian confirmation is required when ANY enabled condition holds.
    "GUARDIAN_IF_OVERNIGHT": True,  # return is on a later calendar day
    "GUARDIAN_IF_AFTER_CURFEW": True,  # return is after the hostel curfew
    "GUARDIAN_IF_LONGER_THAN_HOURS": env.int("EXITS_GUARDIAN_MAX_HOURS", default=8),
    "GUARDIAN_LINK_VALID_HOURS": 24,
    # The pass opens this many minutes before departure and closes at the
    # expected return time (a student is always let back in, but flagged late).
    "PASS_OPENS_MINUTES_BEFORE": 30,
    "MAX_TRIP_DAYS": 7,
    "MAX_DAYS_IN_ADVANCE": 30,
}
DEFAULT_FROM_EMAIL = "Bonita GIKI (demo) <no-reply@bonita.test>"

# ---------------------------------------------------------------------------
# Healthcare access (Phase 6)
# ---------------------------------------------------------------------------
HEALTHCARE = {
    # Curfew runs from each hostel's curfew_time until this local time next morning.
    "CURFEW_ENDS_AT": "06:00",
    "MAX_DAYS_IN_ADVANCE": 14,
    # A doctor marked "available now" can take requests for the next few hours
    # even outside their weekly schedule (e.g. an evening on call).
    "AVAILABLE_NOW_WINDOW_HOURS": 3,
    "MAX_OPEN_REQUESTS": 3,
}
