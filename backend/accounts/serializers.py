from rest_framework import serializers

from .models import Hostel, Role, User


class HostelSerializer(serializers.ModelSerializer):
    class Meta:
        model = Hostel
        fields = ["id", "name", "curfew_time"]


class UserSummarySerializer(serializers.ModelSerializer):
    """Minimal identity for embedding in other resources (no email)."""

    full_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "full_name", "role"]

    def get_full_name(self, user: User) -> str:
        return user.get_full_name() or user.email.split("@")[0]


class CurrentUserSerializer(serializers.ModelSerializer):
    """The signed-in user's own account, including their role profile."""

    full_name = serializers.SerializerMethodField()
    profile = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "full_name", "role", "profile"]

    def get_full_name(self, user: User) -> str:
        return user.get_full_name() or user.email.split("@")[0]

    def get_profile(self, user: User) -> dict | None:
        if user.role == Role.STUDENT and hasattr(user, "studentprofile"):
            p = user.studentprofile
            return {
                "registration_no": p.registration_no,
                "room_no": p.room_no,
                "hostel": HostelSerializer(p.hostel).data,
            }
        if user.role == Role.WARDEN and hasattr(user, "wardenprofile"):
            p = user.wardenprofile
            return {"hostel": HostelSerializer(p.hostel).data, "is_on_duty": p.is_on_duty}
        if user.role == Role.GATE_SECURITY and hasattr(user, "gatesecurityprofile"):
            return {"gate_name": user.gatesecurityprofile.gate_name}
        if user.role == Role.DOCTOR and hasattr(user, "doctorprofile"):
            p = user.doctorprofile
            return {"specialty": p.specialty, "is_available_now": p.is_available_now}
        return None
