"""
Exit workflow: every state change goes through these functions.

Each function runs in a database transaction and locks the rows it changes
(SELECT ... FOR UPDATE), so two near-simultaneous calls cannot both succeed,
e.g. two guards scanning the same pass or two wardens deciding at once.
Views stay thin: they validate input, check the role, and call one function.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta

from django.conf import settings
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import NotFound

from accounts.models import GateSecurityProfile, StudentProfile, WardenProfile
from audit.services import record_action
from core.exceptions import Conflict, Gone
from notifications.models import NotificationKind
from notifications.services import notify, notify_many, send_simulated_email

from .models import (
    ConfirmationStatus,
    ExitRequest,
    ExitStatus,
    GatePass,
    GuardianConfirmation,
    MovementDirection,
    MovementLog,
    PassStatus,
)
from .rules import exit_settings, guardian_rule, pass_window
from .tokens import (
    InvalidPassPayload,
    hash_guardian_link_token,
    new_guardian_link_token,
    new_pass_token,
    new_short_code,
    normalise_short_code,
    read_qr_payload,
)

OPEN_STATUSES = (ExitStatus.PENDING_GUARDIAN, ExitStatus.PENDING_WARDEN, ExitStatus.APPROVED)
PENDING_STATUSES = (ExitStatus.PENDING_GUARDIAN, ExitStatus.PENDING_WARDEN)


def _student_link(request: ExitRequest) -> str:
    return f"/student/exits/{request.pk}"


# ---------------------------------------------------------------------------
# A. Submission
# ---------------------------------------------------------------------------


def submit_exit_request(student: StudentProfile, data: dict) -> ExitRequest:
    departure, expected_return = data["departure_time"], data["expected_return_time"]

    with transaction.atomic():
        # Lock the student row so two quick submissions cannot both pass the overlap check.
        StudentProfile.objects.select_for_update().get(pk=student.pk)

        overlapping = (
            ExitRequest.objects.filter(
                student=student,
                status__in=OPEN_STATUSES,
                departure_time__lt=expected_return,
                expected_return_time__gt=departure,
            )
            .exclude(
                gate_pass__status__in=[PassStatus.RETURNED, PassStatus.EXPIRED, PassStatus.REVOKED]
            )
            .exists()
        )
        if overlapping:
            raise Conflict(
                "You already have an open exit request for this time.", code="overlapping_request"
            )

        rule = guardian_rule(departure, expected_return, student.hostel)
        guardian = student.guardians.order_by("contact_priority").first() if rule.required else None
        request = ExitRequest.objects.create(
            student=student,
            reason=data["reason"],
            destination=data["destination"],
            departure_time=departure,
            expected_return_time=expected_return,
            requires_guardian_confirmation=rule.required,
            # With no guardian on file the warden decides (and must override).
            status=ExitStatus.PENDING_GUARDIAN if guardian else ExitStatus.PENDING_WARDEN,
        )
        record_action(
            student.user,
            "exit_request.submitted",
            request,
            requires_guardian=rule.required,
            rule_reasons=list(rule.reasons),
        )
        if guardian:
            _send_guardian_link(request, guardian)
        else:
            _notify_wardens_new_request(request)
    return request


def _send_guardian_link(request: ExitRequest, guardian) -> None:
    raw, token_hash = new_guardian_link_token()
    GuardianConfirmation.objects.create(
        exit_request=request,
        guardian=guardian,
        token_hash=token_hash,
        expires_at=timezone.now() + timedelta(hours=exit_settings()["GUARDIAN_LINK_VALID_HOURS"]),
    )
    student_name = request.student.user.get_full_name()
    leave = timezone.localtime(request.departure_time)
    back = timezone.localtime(request.expected_return_time)
    link = f"{settings.FRONTEND_BASE_URL}/guardian/confirm/{raw}"
    body = (
        f"Dear {guardian.name},\n\n"
        f"{student_name} has asked to leave campus.\n"
        f"Destination: {request.destination}\n"
        f"Leaving: {leave:%a %d %b, %H:%M}\n"
        f"Returning: {back:%a %d %b, %H:%M}\n\n"
        f"Please confirm or decline here (link valid for "
        f"{exit_settings()['GUARDIAN_LINK_VALID_HOURS']} hours):\n{link}\n\n"
        "This is a demonstration message from the Bonita GIKI prototype."
    )
    # Send only after the transaction commits, so no email goes out for a rolled-back request.
    transaction.on_commit(
        lambda: send_simulated_email(guardian.email, "Please confirm an exit request", body)
    )
    notify(
        request.student.user,
        NotificationKind.EXIT_STATUS,
        "Waiting for your guardian",
        f"We sent a confirmation link to your {guardian.get_relation_display().lower()} "
        "(simulated email).",
        _student_link(request),
    )


def _notify_wardens_new_request(request: ExitRequest) -> None:
    wardens = WardenProfile.objects.filter(hostel_id=request.student.hostel_id).select_related(
        "user"
    )
    notify_many(
        [w.user for w in wardens],
        NotificationKind.EXIT_STATUS,
        "New exit request",
        f"{request.student.user.get_full_name()} → {request.destination}",
        f"/warden/requests/{request.pk}",
    )


# ---------------------------------------------------------------------------
# Cancellation by the student
# ---------------------------------------------------------------------------


def cancel_exit_request(request_id: int, student: StudentProfile) -> ExitRequest:
    with transaction.atomic():
        request = _lock_request(ExitRequest.objects.filter(student=student), request_id)
        gate_pass = GatePass.objects.select_for_update().filter(exit_request=request).first()

        if request.status in PENDING_STATUSES:
            _close_pending_confirmation(request)
        elif (
            request.status == ExitStatus.APPROVED
            and gate_pass
            and gate_pass.current_status == PassStatus.ACTIVE
        ):
            gate_pass.status = PassStatus.REVOKED
            gate_pass.save(update_fields=["status", "updated_at"])
        else:
            raise Conflict("This request can no longer be cancelled.", code="not_cancellable")

        request.status = ExitStatus.CANCELLED
        request.save(update_fields=["status", "updated_at"])
        record_action(student.user, "exit_request.cancelled", request)
    return request


# ---------------------------------------------------------------------------
# C. Warden decision (and E. pass issue on approval)
# ---------------------------------------------------------------------------


def decide_exit_request(
    request_id: int,
    warden: WardenProfile,
    *,
    approve: bool,
    remarks: str,
    override_guardian: bool,
) -> ExitRequest:
    with transaction.atomic():
        request = _lock_request(
            ExitRequest.objects.filter(student__hostel_id=warden.hostel_id), request_id
        )
        if request.status not in PENDING_STATUSES:
            raise Conflict("This request has already been decided.", code="not_pending")

        confirmation = _latest_confirmation(request)
        guardian_confirmed = bool(
            confirmation and confirmation.status == ConfirmationStatus.CONFIRMED
        )
        overridden = False
        if approve:
            if request.expected_return_time <= timezone.now():
                raise Conflict(
                    "The trip's return time has already passed.", code="request_out_of_date"
                )
            if request.requires_guardian_confirmation and not guardian_confirmed:
                if not override_guardian:
                    raise Conflict(
                        "A guardian has not confirmed this trip. Approve with an override "
                        "and a remark if you have checked with the family another way.",
                        code="guardian_confirmation_required",
                    )
                overridden = True

        _close_pending_confirmation(request)
        request.status = ExitStatus.APPROVED if approve else ExitStatus.REJECTED
        request.reviewed_by = warden
        request.reviewed_at = timezone.now()
        request.warden_remarks = remarks
        request.save(
            update_fields=["status", "reviewed_by", "reviewed_at", "warden_remarks", "updated_at"]
        )

        record_action(
            warden.user,
            "exit_request.approved" if approve else "exit_request.rejected",
            request,
            guardian_override=overridden,
        )
        if approve:
            gate_pass = _issue_gate_pass(request)
            record_action(
                warden.user, "gate_pass.issued", gate_pass, short_code=gate_pass.short_code
            )

        notify(
            request.student.user,
            NotificationKind.EXIT_STATUS,
            "Exit request approved" if approve else "Exit request rejected",
            "Your gate pass is ready." if approve else (remarks or "See the warden's remarks."),
            _student_link(request),
        )
    return request


def _issue_gate_pass(request: ExitRequest) -> GatePass:
    valid_from, valid_until = pass_window(request.departure_time, request.expected_return_time)
    # Short codes are random from ~308 million values; retry on the rare collision.
    for _ in range(5):
        try:
            with transaction.atomic():
                return GatePass.objects.create(
                    exit_request=request,
                    token=new_pass_token(),
                    short_code=new_short_code(),
                    valid_from=valid_from,
                    valid_until=valid_until,
                )
        except IntegrityError:
            continue
    raise RuntimeError("Could not generate a unique gate pass code.")


# ---------------------------------------------------------------------------
# D. Guardian confirmation (public, token link)
# ---------------------------------------------------------------------------


def find_confirmation(raw_token: str) -> GuardianConfirmation:
    confirmation = (
        GuardianConfirmation.objects.select_related(
            "exit_request__student__user", "exit_request__student__hostel", "guardian"
        )
        .filter(token_hash=hash_guardian_link_token(raw_token))
        .first()
    )
    if confirmation is None:
        raise NotFound("This link is not valid.", code="link_not_found")
    return confirmation


def respond_to_confirmation(raw_token: str, *, confirm: bool) -> GuardianConfirmation:
    expired = False
    with transaction.atomic():
        confirmation = (
            GuardianConfirmation.objects.select_for_update()
            .filter(token_hash=hash_guardian_link_token(raw_token))
            .first()
        )
        if confirmation is None:
            raise NotFound("This link is not valid.", code="link_not_found")
        if confirmation.status != ConfirmationStatus.PENDING:
            raise Conflict("You have already answered this request.", code="already_answered")

        request = _lock_request(ExitRequest.objects.all(), confirmation.exit_request_id)
        if confirmation.current_status == ConfirmationStatus.EXPIRED:
            confirmation.status = ConfirmationStatus.EXPIRED
            confirmation.save(update_fields=["status", "updated_at"])
            expired = True
        elif request.status != ExitStatus.PENDING_GUARDIAN:
            # Cancelled by the student or already decided by the warden.
            raise Conflict("This request is no longer waiting for you.", code="request_closed")
        else:
            confirmation.status = (
                ConfirmationStatus.CONFIRMED if confirm else ConfirmationStatus.DECLINED
            )
            confirmation.responded_at = timezone.now()
            confirmation.save(update_fields=["status", "responded_at", "updated_at"])
            # Either way the warden makes the final decision; approving after a
            # decline needs an explicit override (see decide_exit_request).
            request.status = ExitStatus.PENDING_WARDEN
            request.save(update_fields=["status", "updated_at"])
            record_action(
                None,
                "guardian.confirmed" if confirm else "guardian.declined",
                request,
                relation=confirmation.guardian.relation,
            )
            notify(
                request.student.user,
                NotificationKind.EXIT_STATUS,
                "Guardian confirmed" if confirm else "Guardian declined",
                "Your request is now with the warden.",
                _student_link(request),
            )
            _notify_wardens_new_request(request)

    if expired:  # raised after commit so the EXPIRED status is saved
        raise Gone(
            "This link has expired. Ask the student to contact the warden.", code="link_expired"
        )
    return confirmation


def _latest_confirmation(request: ExitRequest) -> GuardianConfirmation | None:
    return request.guardian_confirmations.order_by("-created_at").first()


def _close_pending_confirmation(request: ExitRequest) -> None:
    request.guardian_confirmations.filter(status=ConfirmationStatus.PENDING).update(
        status=ConfirmationStatus.EXPIRED, updated_at=timezone.now()
    )


# ---------------------------------------------------------------------------
# F. Verification and G. movement recording at the gate
# ---------------------------------------------------------------------------

_BLOCK_MESSAGES = {
    "pass_not_yet_valid": "This pass is not valid yet.",
    "pass_expired": "This pass has expired.",
    "pass_revoked": "This pass was cancelled.",
    "pass_used": "This pass has already been used for an exit and a return.",
    "already_exited": "The student is already recorded as out.",
    "not_exited": "No exit was recorded for this pass, so a return cannot be recorded.",
    "already_returned": "The return has already been recorded.",
    "request_not_approved": "The exit request is no longer approved.",
}


@dataclass(frozen=True)
class GateCheck:
    allowed_action: str | None
    block_code: str | None

    @property
    def block_message(self) -> str | None:
        return _BLOCK_MESSAGES.get(self.block_code) if self.block_code else None


def check_gate_pass(gate_pass: GatePass, now: datetime | None = None) -> GateCheck:
    """What the gate may do next with this pass, or why it is blocked."""
    now = now or timezone.now()
    status = gate_pass.current_status
    if status == PassStatus.EXITED:
        return GateCheck(MovementDirection.RETURN, None)  # returns are never refused
    if status == PassStatus.ACTIVE:
        if gate_pass.exit_request.status != ExitStatus.APPROVED:
            return GateCheck(None, "request_not_approved")
        if now < gate_pass.valid_from:
            return GateCheck(None, "pass_not_yet_valid")
        return GateCheck(MovementDirection.EXIT, None)
    return GateCheck(
        None,
        {
            PassStatus.EXPIRED: "pass_expired",
            PassStatus.REVOKED: "pass_revoked",
            PassStatus.RETURNED: "pass_used",
        }[status],
    )


def _gate_pass_queryset():
    return GatePass.objects.select_related(
        "exit_request__student__user", "exit_request__student__hostel"
    ).prefetch_related("movements")


def find_gate_pass(code: str) -> GatePass:
    """Look up a pass by its signed QR payload or by its short manual code."""
    code = (code or "").strip()
    if ":" in code:  # QR payload "<token>:<signature>"
        try:
            token = read_qr_payload(code)
        except InvalidPassPayload as exc:
            raise Conflict(
                "This QR code is not a valid gate pass or has been altered.", code="invalid_pass"
            ) from exc
        gate_pass = _gate_pass_queryset().filter(token=token).first()
    else:
        gate_pass = _gate_pass_queryset().filter(short_code=normalise_short_code(code)).first()
    if gate_pass is None:
        raise NotFound("No gate pass matches this code.", code="pass_not_found")
    return gate_pass


def record_movement(
    short_code: str, direction: str, method: str, guard: GateSecurityProfile
) -> MovementLog:
    refused: str | None = None
    with transaction.atomic():
        gate_pass = (
            GatePass.objects.select_for_update(of=("self",))
            .select_related("exit_request")
            .filter(short_code=normalise_short_code(short_code))
            .first()
        )
        if gate_pass is None:
            raise NotFound("No gate pass matches this code.", code="pass_not_found")

        check = check_gate_pass(gate_pass)
        if check.allowed_action != direction:
            refused = _refusal_code(gate_pass, check, direction)
            if (
                gate_pass.status == PassStatus.ACTIVE
                and gate_pass.current_status == PassStatus.EXPIRED
            ):
                gate_pass.status = PassStatus.EXPIRED  # persist the lazy expiry
                gate_pass.save(update_fields=["status", "updated_at"])
        else:
            try:
                with transaction.atomic():
                    movement = MovementLog.objects.create(
                        gate_pass=gate_pass, direction=direction, method=method, recorded_by=guard
                    )
            except IntegrityError:
                # Backstop: the unique (pass, direction) constraint caught a duplicate.
                refused = (
                    "already_exited" if direction == MovementDirection.EXIT else "already_returned"
                )
            else:
                request = gate_pass.exit_request
                late = (
                    direction == MovementDirection.RETURN
                    and movement.recorded_at > request.expected_return_time
                )
                if direction == MovementDirection.EXIT:
                    gate_pass.status = PassStatus.EXITED
                else:
                    gate_pass.status = PassStatus.RETURNED
                    request.status = ExitStatus.COMPLETED
                    request.save(update_fields=["status", "updated_at"])
                gate_pass.save(update_fields=["status", "updated_at"])
                record_action(
                    guard.user,
                    f"gate_pass.{direction.lower()}",
                    gate_pass,
                    method=method,
                    late=late,
                )
                movement.is_late = late
                return movement

    # Refused scans are audited too (outside the rolled-back/finished transaction).
    record_action(guard.user, "gate_pass.refused", gate_pass, attempted=direction, code=refused)
    raise Conflict(_BLOCK_MESSAGES[refused], code=refused)


def _refusal_code(gate_pass: GatePass, check: GateCheck, direction: str) -> str:
    if direction == MovementDirection.EXIT:
        # Blocked pass, or the student is already out (next allowed step is RETURN).
        return check.block_code or "already_exited"
    if gate_pass.status == PassStatus.RETURNED:
        return "already_returned"
    return "not_exited"


def _lock_request(queryset, request_id) -> ExitRequest:
    request = (
        queryset.select_for_update(of=("self",))
        .select_related("student__user", "student__hostel")
        .filter(pk=request_id)
        .first()
    )
    if request is None:
        raise NotFound("Exit request not found.", code="not_found")
    return request
