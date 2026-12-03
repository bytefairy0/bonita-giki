"""
Healthcare serializers, split by audience.

- Students (own requests) and the addressed doctor: AppointmentRequestSerializer
  (includes the reason).
- Wardens: CurfewVisitAlertSerializer, which by construction has NO reason,
  doctor response or doctor identity.
"""

from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import AppointmentRequest, AvailabilitySlot, CurfewVisitAlert, DoctorProfile
from .rules import healthcare_settings, on_duty_now


class AvailabilitySlotSerializer(serializers.ModelSerializer):
    day_name = serializers.CharField(source="get_day_of_week_display", read_only=True)

    class Meta:
        model = AvailabilitySlot
        fields = ["id", "day_of_week", "day_name", "start_time", "end_time"]

    def validate(self, attrs):
        if attrs["end_time"] <= attrs["start_time"]:
            raise serializers.ValidationError({"end_time": "End time must be after start time."})
        return attrs


class DoctorDirectorySerializer(serializers.ModelSerializer):
    """Public-to-students directory entry: no contact details."""

    id = serializers.IntegerField(source="user_id", read_only=True)
    name = serializers.SerializerMethodField()
    availability_slots = AvailabilitySlotSerializer(many=True, read_only=True)
    on_duty_now = serializers.SerializerMethodField()

    class Meta:
        model = DoctorProfile
        fields = [
            "id",
            "name",
            "specialty",
            "is_available_now",
            "on_duty_now",
            "availability_slots",
        ]

    def get_name(self, doctor: DoctorProfile) -> str:
        return doctor.user.get_full_name()

    def get_on_duty_now(self, doctor: DoctorProfile) -> bool:
        """Inside a weekly slot right now (is_available_now is the doctor's own toggle)."""
        return on_duty_now(doctor)


class AvailabilityInputSerializer(serializers.Serializer):
    """PUT /api/doctors/me/availability/: the complete weekly schedule."""

    slots = AvailabilitySlotSerializer(many=True, max_length=28)

    def validate_slots(self, slots):
        by_day: dict[int, list] = {}
        for slot in slots:
            by_day.setdefault(slot["day_of_week"], []).append(slot)
        for day, day_slots in by_day.items():
            day_slots.sort(key=lambda s: s["start_time"])
            for earlier, later in zip(day_slots, day_slots[1:], strict=False):
                if later["start_time"] < earlier["end_time"]:
                    name = AvailabilitySlot.Weekday(day).label
                    raise serializers.ValidationError(f"{name} has overlapping time slots.")
        return slots


class AppointmentRequestSerializer(serializers.ModelSerializer):
    """
    For the student who asked and the doctor addressed only: it includes the
    reason and the doctor's response (health data).
    """

    student = serializers.SerializerMethodField()
    doctor = serializers.SerializerMethodField()
    doctor_id = serializers.PrimaryKeyRelatedField(
        source="doctor",
        queryset=DoctorProfile.objects.filter(user__is_active=True),
        write_only=True,
        error_messages={"does_not_exist": "This doctor does not exist."},
    )
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = AppointmentRequest
        fields = [
            "id",
            "student",
            "doctor",
            "doctor_id",
            "reason",
            "preferred_time",
            "is_after_curfew",
            "status",
            "status_label",
            "doctor_response",
            "responded_at",
            "created_at",
        ]
        read_only_fields = [
            "is_after_curfew",
            "status",
            "doctor_response",
            "responded_at",
            "created_at",
        ]
        extra_kwargs = {"reason": {"max_length": 500}}

    def get_student(self, appointment: AppointmentRequest) -> dict:
        profile = appointment.student
        return {
            "id": profile.user_id,
            "full_name": profile.user.get_full_name(),
            "registration_no": profile.registration_no,
            "hostel": profile.hostel.name,
            "room_no": profile.room_no,
        }

    def get_doctor(self, appointment: AppointmentRequest) -> dict:
        doctor = appointment.doctor
        return {
            "id": doctor.user_id,
            "name": doctor.user.get_full_name(),
            "specialty": doctor.specialty,
        }

    def validate_reason(self, value: str) -> str:
        value = value.strip()
        if len(value) < 5:
            raise serializers.ValidationError("Please describe the reason in a few words.")
        return value

    def validate_preferred_time(self, value):
        if value < timezone.now():
            raise serializers.ValidationError("Preferred time cannot be in the past.")
        days = healthcare_settings()["MAX_DAYS_IN_ADVANCE"]
        if value > timezone.now() + timedelta(days=days):
            raise serializers.ValidationError(f"Requests can be made at most {days} days ahead.")
        return value


class AppointmentDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["ACCEPT", "DEFER", "REDIRECT"])
    response = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        attrs["response"] = attrs["response"].strip()
        if attrs["decision"] != "ACCEPT" and len(attrs["response"]) < 3:
            raise serializers.ValidationError({"response": "Tell the student what to do next."})
        return attrs


class CurfewVisitAlertSerializer(serializers.ModelSerializer):
    """What a warden sees: who needs an MC visit and when. Never why."""

    student_name = serializers.CharField(source="appointment.student.user.get_full_name")
    registration_no = serializers.CharField(source="appointment.student.registration_no")
    room_no = serializers.CharField(source="appointment.student.room_no")
    visit_time = serializers.DateTimeField(source="appointment.preferred_time")
    is_acknowledged = serializers.BooleanField(read_only=True)
    visit_cancelled = serializers.SerializerMethodField()

    class Meta:
        model = CurfewVisitAlert
        fields = [
            "id",
            "student_name",
            "registration_no",
            "room_no",
            "visit_time",
            "created_at",
            "acknowledged_at",
            "is_acknowledged",
            "visit_cancelled",
        ]
        read_only_fields = fields

    def get_visit_cancelled(self, alert: CurfewVisitAlert) -> bool:
        # Whether the visit still happens is not health data; the outcome is.
        return alert.appointment.status == "CANCELLED"
