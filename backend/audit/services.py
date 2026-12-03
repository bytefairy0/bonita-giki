from django.db import models

from .models import AuditLog

# Keys that must never be written to the audit log (health / private data).
_FORBIDDEN_METADATA_KEYS = {"reason", "doctor_response", "password", "token", "notes"}


def record_action(actor, action: str, target: models.Model, **metadata) -> AuditLog:
    """Append an audit entry for `actor` doing `action` on `target`."""
    forbidden = _FORBIDDEN_METADATA_KEYS & metadata.keys()
    if forbidden:
        raise ValueError(f"Sensitive fields must not be audited: {sorted(forbidden)}")

    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        target_type=target._meta.label_lower,
        target_id=str(target.pk),
        metadata=metadata,
    )
