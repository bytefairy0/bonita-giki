from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from accounts.serializers import UserSummarySerializer

from .models import ExitRequest, GatePass, MovementLog, PassStatus
from .rules import exit_settings, guardian_rule
from .tokens import build_qr_payload

# Small allowance so a request submitted "now" isn't rejected by clock skew.
_DEPARTURE_GRACE = timedelta(minutes=5)


class GatePassSerializer(serializers.ModelSerializer):
    """The student's own pass. `qr_payload` is the signed string the QR encodes."""

    qr_payload = serializers.SerializerMethodField()
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = GatePass
        fields = ["short_code", "qr_payload", "valid_from", "valid_until", "status", "status_label"]
        read_only_fields = fields

    def get_qr_payload(self, gate_pass: GatePass) -> str:
        return build_qr_payload(gate_pass.token)


class ExitRequestSerializer(serializers.ModelSerializer):
    """
    Students create requests with this serializer; students and wardens read them.
    Status and decision fields are always read-only: they change only through
    the workflow in exits/services.py.
    """

    student = serializers.SerializerMethodField()
    reviewed_by = UserSummarySerializer(source="reviewed_by.user", read_only=True, default=None)
    status_label = serializers.CharField(source="get_status_display", read_only=True)
    guardian_reasons = serializers.SerializerMethodField()
    guardian_confirmation = serializers.SerializerMethodField()
    gate_pass = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()

    class Meta:
        model = ExitRequest
        fields = [
            "id",
            "student",
            "reason",
            "destination",
            "departure_time",
            "expected_return_time",
            "status",
            "status_label",
            "requires_guardian_confirmation",
            "guardian_reasons",
            "guardian_confirmation",
            "reviewed_by",
            "reviewed_at",
            "warden_remarks",
            "gate_pass",
            "is_overdue",
            "created_at",
        ]
        read_only_fields = [
            "status",
            "requires_guardian_confirmation",
            "reviewed_at",
            "warden_remarks",
            "created_at",
        ]
        extra_kwargs = {
            "reason": {"max_length": 255},
            "destination": {"max_length": 100},
        }

    # --- output -----------------------------------------------------------

    def get_student(self, request: ExitRequest) -> dict:
        profile = request.student
        return {
            "id": profile.user_id,
            "full_name": profile.user.get_full_name(),
            "registration_no": profile.registration_no,
            "room_no": profile.room_no,
            "hostel": profile.hostel.name,
        }

    def get_guardian_reasons(self, request: ExitRequest) -> list[str]:
        if not request.requires_guardian_confirmation:
            return []
        rule = guardian_rule(
            request.departure_time, request.expected_return_time, request.student.hostel
        )
        return list(rule.reasons)

    def get_guardian_confirmation(self, request: ExitRequest) -> dict | None:
        # Uses the view's prefetch (newest first) to avoid a query per row.
        confirmations = list(request.guardian_confirmations.all())
        if not confirmations:
            return None
        latest = confirmations[0]
        return {
            "status": latest.current_status,
            "relation": latest.guardian.get_relation_display(),
            "responded_at": latest.responded_at,
            "expires_at": latest.expires_at,
        }

    def get_gate_pass(self, request: ExitRequest) -> dict | None:
        gate_pass = getattr(request, "gate_pass", None)
        if gate_pass is None:
            return None
        times = {m.direction: m.recorded_at for m in gate_pass.movements.all()}
        status = gate_pass.current_status
        return {
            "status": status,
            "status_label": PassStatus(status).label,
            "valid_from": gate_pass.valid_from,
            "valid_until": gate_pass.valid_until,
            "exited_at": times.get("EXIT"),
            "returned_at": times.get("RETURN"),
        }

    def get_is_overdue(self, request: ExitRequest) -> bool:
        gate_pass = getattr(request, "gate_pass", None)
        return bool(
            gate_pass
            and gate_pass.status == PassStatus.EXITED
            and request.expected_return_time < timezone.now()
        )

    # --- input validation -----------------------------------------------------

    def validate_reason(self, value: str) -> str:
        value = value.strip()
        if len(value) < 3:
            raise serializers.ValidationError("Please give a short reason.")
        return value

    def validate_destination(self, value: str) -> str:
        value = value.strip()
        if not value:
            raise serializers.ValidationError("Destination is required.")
        return value

    def validate(self, attrs):
        cfg = exit_settings()
        now = timezone.now()
        departure = attrs.get("departure_time")
        expected_return = attrs.get("expected_return_time")
        if departure and departure < now - _DEPARTURE_GRACE:
            raise serializers.ValidationError(
                {"departure_time": "Departure cannot be in the past."}
            )
        if departure and departure > now + timedelta(days=cfg["MAX_DAYS_IN_ADVANCE"]):
            raise serializers.ValidationError(
                {
                    "departure_time": "Requests can be made at most "
                    f"{cfg['MAX_DAYS_IN_ADVANCE']} days ahead."
                }
            )
        if departure and expected_return and expected_return <= departure:
            raise serializers.ValidationError(
                {"expected_return_time": "Return time must be after departure."}
            )
        if (
            departure
            and expected_return
            and expected_return - departure > timedelta(days=cfg["MAX_TRIP_DAYS"])
        ):
            raise serializers.ValidationError(
                {
                    "expected_return_time": "A single trip can last at most "
                    f"{cfg['MAX_TRIP_DAYS']} days."
                }
            )
        return attrs


class ExitDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["APPROVE", "REJECT"])
    remarks = serializers.CharField(max_length=255, required=False, allow_blank=True, default="")
    override_guardian = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        attrs["remarks"] = attrs["remarks"].strip()
        needs_remark = attrs["decision"] == "REJECT" or attrs["override_guardian"]
        if needs_remark and len(attrs["remarks"]) < 3:
            message = (
                "Please tell the student why."
                if attrs["decision"] == "REJECT"
                else "Explain how the trip was confirmed with the family."
            )
            raise serializers.ValidationError({"remarks": message})
        if attrs["decision"] == "REJECT":
            attrs["override_guardian"] = False
        return attrs


class GuardianResponseSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["CONFIRM", "DECLINE"])


class GateCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=200, trim_whitespace=True)


class MovementInputSerializer(serializers.Serializer):
    method = serializers.ChoiceField(choices=["SCAN", "MANUAL"])


class MovementLogSerializer(serializers.ModelSerializer):
    """A gate event for the security log: who went through, never why."""

    direction_label = serializers.CharField(source="get_direction_display", read_only=True)
    short_code = serializers.CharField(source="gate_pass.short_code", read_only=True)
    student_name = serializers.SerializerMethodField()
    registration_no = serializers.CharField(
        source="gate_pass.exit_request.student.registration_no", read_only=True
    )

    class Meta:
        model = MovementLog
        fields = [
            "id",
            "direction",
            "direction_label",
            "method",
            "recorded_at",
            "short_code",
            "student_name",
            "registration_no",
        ]
        read_only_fields = fields

    def get_student_name(self, movement: MovementLog) -> str:
        return movement.gate_pass.exit_request.student.user.get_full_name()
