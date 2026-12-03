"""
Identity and people.

- User: login identity + role. Role-specific data lives in one profile per role.
- Profiles use the user as their primary key (one profile per user) and refuse
  to attach to a user with the wrong role.
- Guardians are NOT users (decision D2): they confirm exits through a
  tokenised link, so they are plain records owned by a student.
"""

from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.core.exceptions import ValidationError
from django.core.validators import RegexValidator
from django.db import models

from core.models import TimeStampedModel


class Role(models.TextChoices):
    STUDENT = "STUDENT", "Student"
    WARDEN = "WARDEN", "Warden"
    GATE_SECURITY = "GATE_SECURITY", "Gate security"
    DOCTOR = "DOCTOR", "MC doctor"
    ADMIN = "ADMIN", "Administrator"


class UserManager(BaseUserManager):
    """Manager for a user model that logs in with email instead of a username."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        email = self.normalize_email(email).lower()
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("role", Role.ADMIN)
        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")
        return self._create_user(email, password, **extra_fields)


class User(AbstractUser):
    username = None
    email = models.EmailField("email address", unique=True)
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STUDENT)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    objects = UserManager()

    class Meta:
        ordering = ["email"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(role__in=Role.values),
                name="accounts_user_role_valid",
            ),
        ]

    def __str__(self):
        return f"{self.email} ({self.role})"


# ---------------------------------------------------------------------------
# Hostels and role profiles
# ---------------------------------------------------------------------------


class Hostel(models.Model):
    name = models.CharField(max_length=50, unique=True)
    curfew_time = models.TimeField(help_text="Local time after which leaving needs permission.")

    class Meta:
        ordering = ["name"]

    def __str__(self):
        return self.name


class RoleProfile(models.Model):
    """Base for profiles: one per user, and only for users with the matching role."""

    required_role: str = ""

    user = models.OneToOneField(User, on_delete=models.CASCADE, primary_key=True)

    class Meta:
        abstract = True

    def __str__(self):
        return self.user.get_full_name() or self.user.email

    def save(self, *args, **kwargs):
        # Enforced on every save, not only in forms: the role/profile pairing is
        # what permission checks rely on.
        self.clean()
        super().save(*args, **kwargs)

    def clean(self):
        super().clean()
        if self.user_id and self.user.role != self.required_role:
            label = self._meta.verbose_name
            raise ValidationError(
                {"user": f"A {label} requires a user with role {self.required_role}."}
            )


class StudentProfile(RoleProfile):
    required_role = Role.STUDENT

    hostel = models.ForeignKey(Hostel, on_delete=models.PROTECT, related_name="students")
    registration_no = models.CharField(
        max_length=20,
        unique=True,
        validators=[RegexValidator(r"^[0-9]{7}$", "Registration number must be 7 digits.")],
    )
    room_no = models.CharField(max_length=10)


class WardenProfile(RoleProfile):
    required_role = Role.WARDEN

    hostel = models.ForeignKey(Hostel, on_delete=models.PROTECT, related_name="wardens")
    is_on_duty = models.BooleanField(
        default=False, help_text="On-duty wardens receive after-curfew MC visit alerts."
    )


class GateSecurityProfile(RoleProfile):
    required_role = Role.GATE_SECURITY

    gate_name = models.CharField(max_length=50)


class GuardianRelation(models.TextChoices):
    MOTHER = "MOTHER", "Mother"
    FATHER = "FATHER", "Father"
    GUARDIAN = "GUARDIAN", "Legal guardian"
    OTHER = "OTHER", "Other approved contact"


class Guardian(TimeStampedModel):
    """Parent/guardian contact for a student. Not a login account."""

    Relation = GuardianRelation

    student = models.ForeignKey(StudentProfile, on_delete=models.CASCADE, related_name="guardians")
    name = models.CharField(max_length=100)
    relation = models.CharField(max_length=20, choices=Relation.choices)
    email = models.EmailField()
    phone = models.CharField(max_length=20, blank=True)
    contact_priority = models.PositiveSmallIntegerField(default=1, help_text="1 = contacted first.")

    class Meta:
        ordering = ["student", "contact_priority"]
        constraints = [
            models.UniqueConstraint(
                fields=["student", "contact_priority"], name="accounts_guardian_unique_priority"
            ),
            models.CheckConstraint(
                condition=models.Q(contact_priority__gte=1),
                name="accounts_guardian_priority_positive",
            ),
            models.CheckConstraint(
                condition=models.Q(relation__in=GuardianRelation.values),
                name="accounts_guardian_relation_valid",
            ),
        ]

    def __str__(self):
        return f"{self.name} ({self.get_relation_display()} of {self.student})"
