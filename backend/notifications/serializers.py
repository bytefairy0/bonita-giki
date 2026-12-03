from rest_framework import serializers

from .models import EmergencyNotice, Notification


class NotificationSerializer(serializers.ModelSerializer):
    is_read = serializers.BooleanField(read_only=True)

    class Meta:
        model = Notification
        fields = [
            "id",
            "kind",
            "channel",
            "title",
            "message",
            "link",
            "created_at",
            "read_at",
            "is_read",
        ]
        read_only_fields = fields


class EmergencyNoticeSerializer(serializers.ModelSerializer):
    class Meta:
        model = EmergencyNotice
        fields = ["id", "title", "body", "updated_at"]
        read_only_fields = fields


class EmergencyNoticeInputSerializer(serializers.Serializer):
    title = serializers.CharField(max_length=120)
    body = serializers.CharField(max_length=500)

    def validate(self, attrs):
        attrs = {key: value.strip() for key, value in attrs.items()}
        if len(attrs["title"]) < 5:
            raise serializers.ValidationError({"title": "Give the notice a clear title."})
        if len(attrs["body"]) < 20:
            raise serializers.ValidationError({"body": "Say what students should do."})
        return attrs
