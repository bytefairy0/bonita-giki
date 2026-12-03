"""
Cross-table consistency rules that single-table database constraints cannot
express. Used by `manage.py check_consistency` and by the test suite.

Each rule yields human-readable problems; an empty result means consistent.
"""

from collections.abc import Iterator

from django.db.models import Count, Q

from accounts.models import Role, User
from exits.models import ExitRequest, ExitStatus, GatePass, MovementDirection, PassStatus
from healthcare.models import CurfewVisitAlert


def _movements(gate_pass: GatePass) -> dict[str, object]:
    return {m.direction: m.recorded_at for m in gate_pass.movements.all()}


def gate_pass_problems() -> Iterator[str]:
    passes = GatePass.objects.select_related("exit_request").prefetch_related("movements")
    for gate_pass in passes:
        moves = _movements(gate_pass)
        request = gate_pass.exit_request
        label = f"Gate pass {gate_pass.short_code} (request #{request.pk})"
        has_exit = MovementDirection.EXIT in moves
        has_return = MovementDirection.RETURN in moves

        if gate_pass.status == PassStatus.EXITED:
            if not has_exit or has_return:
                yield f"{label}: EXITED needs exactly an exit movement and no return."
            if request.status != ExitStatus.APPROVED:
                yield f"{label}: student is out but the request is {request.status}."
        elif gate_pass.status == PassStatus.RETURNED:
            if not (has_exit and has_return):
                yield f"{label}: RETURNED needs both an exit and a return movement."
            elif moves[MovementDirection.RETURN] < moves[MovementDirection.EXIT]:
                yield f"{label}: return was recorded before the exit."
            if request.status != ExitStatus.COMPLETED:
                yield f"{label}: pass returned but the request is {request.status}."
        elif moves:
            yield f"{label}: a {gate_pass.status} pass must have no movements."

        if has_return and not has_exit:
            yield f"{label}: return recorded without an exit."


def exit_request_problems() -> Iterator[str]:
    requests = ExitRequest.objects.select_related("gate_pass")
    for request in requests:
        gate_pass = getattr(request, "gate_pass", None)
        label = f"Exit request #{request.pk}"
        if request.status in (ExitStatus.APPROVED, ExitStatus.COMPLETED) and gate_pass is None:
            yield f"{label}: {request.status} but no gate pass was issued."
        if request.status in (
            ExitStatus.PENDING_GUARDIAN,
            ExitStatus.PENDING_WARDEN,
            ExitStatus.REJECTED,
        ):
            if gate_pass is not None:
                yield f"{label}: {request.status} must not have a gate pass."
        if (
            request.status == ExitStatus.CANCELLED
            and gate_pass
            and gate_pass.status != PassStatus.REVOKED
        ):
            yield f"{label}: cancelled but its pass is {gate_pass.status}, not REVOKED."
        if (
            request.status == ExitStatus.PENDING_GUARDIAN
            and not request.requires_guardian_confirmation
        ):
            yield f"{label}: waiting for a guardian although none is required."

    pending_links = (
        ExitRequest.objects.exclude(status=ExitStatus.PENDING_GUARDIAN)
        .annotate(
            open_links=Count(
                "guardian_confirmations", filter=Q(guardian_confirmations__status="PENDING")
            )
        )
        .filter(open_links__gt=0)
    )
    for request in pending_links:
        yield f"Exit request #{request.pk}: {request.status} but a guardian link is still open."


def healthcare_problems() -> Iterator[str]:
    for alert in CurfewVisitAlert.objects.select_related("appointment__student", "warden"):
        appointment = alert.appointment
        if not appointment.is_after_curfew:
            yield f"Curfew alert #{alert.pk}: appointment #{appointment.pk} is not after curfew."
        if alert.warden.hostel_id != appointment.student.hostel_id:
            yield f"Curfew alert #{alert.pk}: sent to a warden of another hostel."


def account_problems() -> Iterator[str]:
    profile_for = {
        Role.STUDENT: "studentprofile",
        Role.WARDEN: "wardenprofile",
        Role.GATE_SECURITY: "gatesecurityprofile",
        Role.DOCTOR: "doctorprofile",
    }
    for user in User.objects.filter(is_active=True).exclude(role=Role.ADMIN):
        if not hasattr(user, profile_for[user.role]):
            yield f"User {user.email}: active {user.role} without a {user.role.lower()} profile."


RULES = {
    "gate passes": gate_pass_problems,
    "exit requests": exit_request_problems,
    "healthcare": healthcare_problems,
    "accounts": account_problems,
}


def all_problems() -> list[str]:
    return [problem for rule in RULES.values() for problem in rule()]
