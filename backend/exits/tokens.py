"""
Token helpers for gate passes and guardian links (decision D5).

QR payload  = "<token>:<signature>"
  token     : 256-bit random value, stored on the GatePass, meaningless on its own.
  signature : HMAC (Django signing, keyed with SECRET_KEY) so a hand-edited or
              copied-and-modified code is rejected as ALTERED before any lookup.
Short code  = 7-character manual fallback "ABC-123" from an unambiguous alphabet.
Guardian links carry a random token; only its SHA-256 hash is stored.
"""

import hashlib
import secrets

from django.core import signing

_PASS_SIGNER_SALT = "bonita-giki.gate-pass"
# No 0/O, 1/I/L, 5/S, 8/B: easy to read aloud and type at the gate.
_SHORT_CODE_ALPHABET = "ACDEFGHJKMNPQRTUVWXY234679"


class InvalidPassPayload(Exception):
    """The scanned QR payload was not produced by this server (altered or garbage)."""


def new_pass_token() -> str:
    return secrets.token_urlsafe(32)


def new_short_code() -> str:
    chars = "".join(secrets.choice(_SHORT_CODE_ALPHABET) for _ in range(6))
    return f"{chars[:3]}-{chars[3:]}"


def normalise_short_code(raw: str) -> str:
    """Accept what a guard might type: lower case, spaces, missing dash."""
    cleaned = "".join(ch for ch in raw.upper() if ch.isalnum())
    return f"{cleaned[:3]}-{cleaned[3:]}" if len(cleaned) == 6 else raw.strip().upper()


def build_qr_payload(token: str) -> str:
    return signing.Signer(salt=_PASS_SIGNER_SALT).sign(token)


def read_qr_payload(payload: str) -> str:
    """Return the pass token inside a QR payload, or raise InvalidPassPayload."""
    try:
        return signing.Signer(salt=_PASS_SIGNER_SALT).unsign(payload.strip())
    except signing.BadSignature as exc:
        raise InvalidPassPayload("Pass code is invalid or has been altered.") from exc


def new_guardian_link_token() -> tuple[str, str]:
    """Return (raw token for the link, hash to store)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_guardian_link_token(raw)


def hash_guardian_link_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()
