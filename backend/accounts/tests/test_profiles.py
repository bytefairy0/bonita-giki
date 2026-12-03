import pytest
from django.core.exceptions import ValidationError
from django.db import IntegrityError
from django.db.models import ProtectedError

from accounts.models import Guardian, Role, StudentProfile, WardenProfile
from healthcare.models import DoctorProfile

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    ("profile_model", "extra_fields"),
    [
        (StudentProfile, {"registration_no": "2026999", "room_no": "A-1"}),
        (WardenProfile, {}),
        (DoctorProfile, {"specialty": "General"}),
    ],
)
def test_profile_rejects_user_with_wrong_role(make_user, hostel, profile_model, extra_fields):
    wrong_user = make_user(Role.GATE_SECURITY)
    if profile_model in (StudentProfile, WardenProfile):
        extra_fields = {**extra_fields, "hostel": hostel}

    with pytest.raises(ValidationError):
        profile_model.objects.create(user=wrong_user, **extra_fields)
    assert not profile_model.objects.exists()


def test_profile_accepts_matching_role(make_student):
    student = make_student()
    assert student.user.role == Role.STUDENT
    assert student.pk == student.user.pk  # the user is the primary key


def test_user_can_have_only_one_student_profile(make_student, hostel):
    student = make_student()
    with pytest.raises(IntegrityError):
        StudentProfile.objects.create(
            user=student.user, hostel=hostel, registration_no="2026998", room_no="B-1"
        )


def test_registration_number_must_be_unique(make_student):
    make_student(registration_no="2026111")
    with pytest.raises(IntegrityError):
        make_student(registration_no="2026111")


def test_registration_number_format_is_validated(make_student):
    student = make_student()
    student.registration_no = "12AB"
    with pytest.raises(ValidationError) as exc:
        student.full_clean()
    assert "registration_no" in exc.value.message_dict


def test_hostel_with_students_cannot_be_deleted(make_student, hostel):
    make_student(hostel=hostel)
    with pytest.raises(ProtectedError):
        hostel.delete()


def test_guardian_priority_is_unique_per_student(make_student):
    student = make_student()  # already has a priority-1 guardian
    with pytest.raises(IntegrityError):
        Guardian.objects.create(
            student=student,
            name="Second",
            relation="FATHER",
            email="x@example.test",
            contact_priority=1,
        )


def test_guardian_priority_must_be_positive(make_student):
    student = make_student()
    with pytest.raises(IntegrityError):
        Guardian.objects.create(
            student=student,
            name="Zero",
            relation="FATHER",
            email="z@example.test",
            contact_priority=0,
        )


def test_guardian_relation_is_restricted(make_student):
    student = make_student()
    with pytest.raises(IntegrityError):
        Guardian.objects.create(
            student=student,
            name="Sibling",
            relation="SISTER",
            email="s@example.test",
            contact_priority=2,
        )
