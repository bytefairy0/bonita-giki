import pytest
from django.contrib.auth import authenticate, get_user_model
from django.db import IntegrityError

from accounts.models import Role

User = get_user_model()

pytestmark = pytest.mark.django_db


def test_custom_user_model_is_active():
    assert User._meta.label == "accounts.User"


def test_create_user_uses_email_and_hashes_password():
    user = User.objects.create_user(email="Student.One@Example.TEST", password="s3cure-pass!")

    assert user.email == "student.one@example.test"
    assert user.role == Role.STUDENT
    assert user.password != "s3cure-pass!"
    assert user.check_password("s3cure-pass!")
    assert not user.is_staff
    assert not user.is_superuser


def test_create_user_requires_email():
    with pytest.raises(ValueError):
        User.objects.create_user(email="", password="x")


def test_create_superuser_defaults_to_admin_role():
    admin = User.objects.create_superuser(email="admin@example.test", password="adm1n-pass!")

    assert admin.role == Role.ADMIN
    assert admin.is_staff
    assert admin.is_superuser


def test_email_must_be_unique():
    User.objects.create_user(email="dup@example.test", password="x")
    with pytest.raises(IntegrityError):
        User.objects.create_user(email="dup@example.test", password="y")


def test_invalid_role_rejected_by_database_constraint():
    with pytest.raises(IntegrityError):
        User.objects.create_user(email="bad@example.test", password="x", role="PARENT")


def test_authenticate_with_email():
    User.objects.create_user(email="w@example.test", password="w4rden-pass!", role=Role.WARDEN)

    assert authenticate(email="w@example.test", password="w4rden-pass!") is not None
    assert authenticate(email="w@example.test", password="wrong") is None
