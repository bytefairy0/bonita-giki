"""
Production-like settings (e.g. a demo server behind HTTPS).

Use with DJANGO_SETTINGS_MODULE=config.settings.prod. Everything secret or
host-specific comes from environment variables; see docs/deployment.md.
`python manage.py check --deploy` leaves only the two HSTS opt-ins below
(W005, W021), which are off on purpose for a demo domain.
"""

from .base import *  # noqa: F401,F403
from .base import env

DEBUG = False

# Required: no defaults, so a missing value fails loudly at start-up.
ALLOWED_HOSTS = env.list("DJANGO_ALLOWED_HOSTS")
CSRF_TRUSTED_ORIGINS = env.list("DJANGO_CSRF_TRUSTED_ORIGINS")

# HTTPS only. Behind a reverse proxy (nginx) that terminates TLS and sets
# X-Forwarded-Proto, Django still knows the request was secure.
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
SECURE_SSL_REDIRECT = env.bool("DJANGO_SECURE_SSL_REDIRECT", default=True)
SESSION_COOKIE_SECURE = True
CSRF_COOKIE_SECURE = True
# Start small: a long HSTS max-age is hard to undo if HTTPS is later removed.
SECURE_HSTS_SECONDS = env.int("DJANGO_SECURE_HSTS_SECONDS", default=3600)
# Opt-in only: both are very hard to undo and affect every subdomain/browser.
SECURE_HSTS_INCLUDE_SUBDOMAINS = env.bool("DJANGO_SECURE_HSTS_INCLUDE_SUBDOMAINS", default=False)
SECURE_HSTS_PRELOAD = env.bool("DJANGO_SECURE_HSTS_PRELOAD", default=False)
SECURE_CONTENT_TYPE_NOSNIFF = True
SECURE_REFERRER_POLICY = "same-origin"
X_FRAME_OPTIONS = "DENY"

# Only the API is served by Django; the browsable API is a development aid.
REST_FRAMEWORK = {
    **REST_FRAMEWORK,  # noqa: F405
    # nginx adds exactly one X-Forwarded-For entry; trust that one only.
    "NUM_PROXIES": env.int("DJANGO_NUM_PROXIES", default=1),
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "root": {"handlers": ["console"], "level": "INFO"},
    "loggers": {
        "django.request": {"handlers": ["console"], "level": "WARNING", "propagate": False}
    },
}
