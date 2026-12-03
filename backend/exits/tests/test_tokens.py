import re

import pytest
from django.core import signing

from exits import tokens


def test_pass_tokens_are_long_and_unpredictable():
    generated = {tokens.new_pass_token() for _ in range(200)}
    assert len(generated) == 200
    assert all(len(t) >= 43 for t in generated)  # 32 random bytes, base64url


def test_qr_payload_round_trip():
    token = tokens.new_pass_token()
    payload = tokens.build_qr_payload(token)

    assert payload.startswith(token + ":")
    assert tokens.read_qr_payload(payload) == token


def test_qr_payload_contains_no_personal_data():
    payload = tokens.build_qr_payload(tokens.new_pass_token())
    # Only the random token and its signature: URL-safe base64 characters and one separator.
    assert re.fullmatch(r"[A-Za-z0-9_-]+:[A-Za-z0-9_-]+", payload)


@pytest.mark.parametrize(
    "tamper",
    [
        lambda p: "X" + p[1:],  # edited token
        lambda p: p[:-1] + ("A" if p[-1] != "A" else "B"),  # edited signature
        lambda p: p.split(":")[0],  # signature removed
        lambda p: "not-a-pass",
        lambda p: "",
    ],
)
def test_altered_payload_is_rejected(tamper):
    payload = tokens.build_qr_payload(tokens.new_pass_token())
    with pytest.raises(tokens.InvalidPassPayload):
        tokens.read_qr_payload(tamper(payload))


def test_payload_signed_for_another_purpose_is_rejected():
    token = tokens.new_pass_token()
    foreign = signing.Signer(salt="something-else").sign(token)
    with pytest.raises(tokens.InvalidPassPayload):
        tokens.read_qr_payload(foreign)


def test_short_code_format_avoids_ambiguous_characters():
    for _ in range(200):
        code = tokens.new_short_code()
        assert re.fullmatch(r"[A-Z0-9]{3}-[A-Z0-9]{3}", code)
        assert not set(code) & set("0O1IL5S8B")


@pytest.mark.parametrize("typed", ["k7q2mx", "K7Q 2MX", " k7q-2mx ", "K7Q-2MX"])
def test_short_code_normalisation(typed):
    assert tokens.normalise_short_code(typed) == "K7Q-2MX"


def test_guardian_link_token_is_hashed():
    raw, stored = tokens.new_guardian_link_token()
    assert raw not in stored
    assert stored == tokens.hash_guardian_link_token(raw)
    assert stored != tokens.hash_guardian_link_token(raw + "x")
