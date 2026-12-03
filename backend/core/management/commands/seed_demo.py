"""
Create synthetic demonstration data.

    python manage.py seed_demo            # create (refuses if demo data exists)
    python manage.py seed_demo --reset    # remove existing demo data first

Every person, hostel, doctor and request here is made up. All demo accounts use
the reserved `.test` domain and share the password from DEMO_USER_PASSWORD.
"""

import os
from datetime import datetime, time, timedelta

from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from accounts.models import (
    GateSecurityProfile,
    Guardian,
    Hostel,
    Role,
    StudentProfile,
    User,
    WardenProfile,
)
from exits.models import (
    ExitRequest,
    GatePass,
    GuardianConfirmation,
    MovementLog,
)
from exits.tokens import new_guardian_link_token, new_pass_token, new_short_code
from healthcare.models import AppointmentRequest, AvailabilitySlot, CurfewVisitAlert, DoctorProfile
from notifications.models import EmergencyNotice, Notification

DEMO_DOMAIN = "demo.bonita.test"
DEMO_HOSTELS = [("Rose Hall", time(22, 0)), ("Jasmine Hall", time(21, 30))]


def demo_email(local: str) -> str:
    return f"{local}@{DEMO_DOMAIN}"


class Command(BaseCommand):
    help = "Create synthetic demo users, requests and appointments for local development."

    def add_arguments(self, parser):
        parser.add_argument("--reset", action="store_true", help="Delete existing demo data first.")
        parser.add_argument(
            "--allow-non-debug",
            action="store_true",
            help="Allow running with DEBUG=False (never on a real deployment).",
        )

    def handle(self, *args, reset: bool, allow_non_debug: bool, **options):
        if not settings.DEBUG and not allow_non_debug:
            raise CommandError("Refusing to seed demo data with DEBUG=False.")

        password = os.environ.get("DEMO_USER_PASSWORD") or getattr(
            settings, "DEMO_USER_PASSWORD", ""
        )
        if not password:
            raise CommandError("Set DEMO_USER_PASSWORD in backend/.env first (see .env.example).")
        try:
            validate_password(password)
        except ValidationError as exc:
            raise CommandError(f"DEMO_USER_PASSWORD is too weak: {' '.join(exc.messages)}") from exc

        with transaction.atomic():
            if User.objects.filter(email__endswith=f"@{DEMO_DOMAIN}").exists():
                if not reset:
                    raise CommandError("Demo data already exists. Use --reset to recreate it.")
                self._delete_demo_data()
            links = self._create(password)

        self._report(links)

    # ------------------------------------------------------------------ reset

    def _delete_demo_data(self):
        demo_users = User.objects.filter(email__endswith=f"@{DEMO_DOMAIN}")
        students = StudentProfile.objects.filter(user__in=demo_users)
        MovementLog.objects.filter(gate_pass__exit_request__student__in=students).delete()
        GatePass.objects.filter(exit_request__student__in=students).delete()
        ExitRequest.objects.filter(student__in=students).delete()  # cascades confirmations
        AppointmentRequest.objects.filter(student__in=students).delete()  # cascades alerts
        EmergencyNotice.objects.filter(created_by__in=demo_users).delete()
        demo_users.delete()  # cascades profiles, guardians, slots, notifications
        Hostel.objects.filter(name__in=[name for name, _ in DEMO_HOSTELS]).delete()
        self.stdout.write("Removed existing demo data.")

    # ----------------------------------------------------------------- create

    def _user(self, local, first, last, role, password, **extra) -> User:
        return User.objects.create_user(
            email=demo_email(local),
            password=password,
            first_name=first,
            last_name=last,
            role=role,
            **extra,
        )

    def _create(self, password: str) -> list[str]:
        now = timezone.now()
        today = timezone.localdate()

        def at(day_offset: int, hour: int, minute: int = 0) -> datetime:
            naive = datetime.combine(today + timedelta(days=day_offset), time(hour, minute))
            return timezone.make_aware(naive)

        rose, jasmine = (Hostel.objects.create(name=n, curfew_time=t) for n, t in DEMO_HOSTELS)

        admin = self._user(
            "admin", "Demo", "Admin", Role.ADMIN, password, is_staff=True, is_superuser=True
        )

        warden_rose = WardenProfile.objects.create(
            user=self._user("warden.rose", "Saima", "Warden", Role.WARDEN, password),
            hostel=rose,
            is_on_duty=True,
        )
        warden_jasmine = WardenProfile.objects.create(
            user=self._user("warden.jasmine", "Nadia", "Warden", Role.WARDEN, password),
            hostel=jasmine,
            is_on_duty=True,
        )
        gate_main = GateSecurityProfile.objects.create(
            user=self._user("gate.main", "Main", "Gate", Role.GATE_SECURITY, password),
            gate_name="Main gate",
        )
        GateSecurityProfile.objects.create(
            user=self._user("gate.north", "North", "Gate", Role.GATE_SECURITY, password),
            gate_name="North gate",
        )

        doctors = {}
        for local, first, last, specialty, available, slots in [
            (
                "dr.amna",
                "Amna",
                "Rauf",
                "General physician",
                True,
                [(d, 9, 17) for d in range(0, 5)],
            ),
            (
                "dr.farah",
                "Farah",
                "Siddiqui",
                "Women's health",
                False,
                [(d, 14, 22) for d in (0, 2, 4, 5)],
            ),
            (
                "dr.zainab",
                "Zainab",
                "Malik",
                "General physician",
                False,
                [(d, 18, 23) for d in (1, 3, 5, 6)],
            ),
        ]:
            doctor = DoctorProfile.objects.create(
                user=self._user(local, first, last, Role.DOCTOR, password),
                specialty=specialty,
                is_available_now=available,
            )
            AvailabilitySlot.objects.bulk_create(
                AvailabilitySlot(doctor=doctor, day_of_week=d, start_time=time(s), end_time=time(e))
                for d, s, e in slots
            )
            doctors[local] = doctor

        student_specs = [
            ("student.ayesha", "Ayesha", "Khan", rose, "2026001", "R-104"),
            ("student.hira", "Hira", "Aslam", rose, "2026002", "R-211"),
            ("student.mahnoor", "Mahnoor", "Iqbal", rose, "2026003", "R-302"),
            ("student.sana", "Sana", "Javed", jasmine, "2026004", "J-115"),
            ("student.zoya", "Zoya", "Tariq", jasmine, "2026005", "J-208"),
            ("student.iqra", "Iqra", "Hassan", jasmine, "2026006", "J-310"),
        ]
        students = []
        for local, first, last, hostel, reg, room in student_specs:
            student = StudentProfile.objects.create(
                user=self._user(local, first, last, Role.STUDENT, password),
                hostel=hostel,
                registration_no=reg,
                room_no=room,
            )
            Guardian.objects.create(
                student=student,
                name=f"Parent of {first}",
                relation=Guardian.Relation.MOTHER,
                email=demo_email(f"guardian.{first.lower()}"),
                contact_priority=1,
            )
            students.append(student)
        ayesha, hira, mahnoor, sana, zoya, iqra = students

        def exit_request(student, status, depart, back, **extra):
            return ExitRequest.objects.create(
                student=student,
                reason=extra.pop("reason", "Pharmacy and groceries"),
                destination=extra.pop("destination", "Topi bazaar"),
                departure_time=depart,
                expected_return_time=back,
                status=status,
                **extra,
            )

        def decided(warden):
            return {"reviewed_by": warden, "reviewed_at": now - timedelta(hours=1)}

        def gate_pass(request, status, valid_from, valid_until):
            return GatePass.objects.create(
                exit_request=request,
                token=new_pass_token(),
                short_code=new_short_code(),
                valid_from=valid_from,
                valid_until=valid_until,
                status=status,
            )

        # Pending: waiting for the warden.
        exit_request(ayesha, ExitRequest.Status.PENDING_WARDEN, at(1, 15), at(1, 19, 30))

        # Pending: waiting for a guardian (link printed below for demos).
        hira_request = exit_request(
            hira,
            ExitRequest.Status.PENDING_GUARDIAN,
            at(1, 10),
            at(2, 18),
            destination="Islamabad (family visit)",
            reason="Weekend family visit",
            requires_guardian_confirmation=True,
        )
        raw_token, token_hash = new_guardian_link_token()
        GuardianConfirmation.objects.create(
            exit_request=hira_request,
            guardian=hira.guardians.first(),
            token_hash=token_hash,
            expires_at=now + timedelta(hours=24),
        )

        # Approved, pass active today.
        approved = exit_request(
            mahnoor,
            ExitRequest.Status.APPROVED,
            at(0, 15),
            at(0, 19, 30),
            warden_remarks="Back before curfew.",
            **decided(warden_rose),
        )
        gate_pass(approved, GatePass.Status.ACTIVE, at(0, 14, 30), at(0, 20))

        # Approved, student is currently out.
        out = exit_request(
            sana, ExitRequest.Status.APPROVED, at(0, 12), at(0, 18), **decided(warden_jasmine)
        )
        out_pass = gate_pass(out, GatePass.Status.EXITED, at(0, 11, 30), at(0, 19))
        MovementLog.objects.create(
            gate_pass=out_pass, direction="EXIT", method="SCAN", recorded_by=gate_main
        )

        # Completed: exited and returned yesterday.
        done = exit_request(
            zoya, ExitRequest.Status.COMPLETED, at(-1, 10), at(-1, 16), **decided(warden_jasmine)
        )
        done_pass = gate_pass(done, GatePass.Status.RETURNED, at(-1, 9, 30), at(-1, 17))
        MovementLog.objects.create(
            gate_pass=done_pass, direction="EXIT", method="SCAN", recorded_by=gate_main
        )
        MovementLog.objects.create(
            gate_pass=done_pass, direction="RETURN", method="MANUAL", recorded_by=gate_main
        )

        # Rejected.
        exit_request(
            iqra,
            ExitRequest.Status.REJECTED,
            at(0, 21),
            at(0, 23, 30),
            destination="Swabi",
            warden_remarks="Return time is after curfew.",
            **decided(warden_jasmine),
        )

        # Old approval whose pass was never used.
        stale = exit_request(
            ayesha, ExitRequest.Status.APPROVED, at(-3, 11), at(-3, 15), **decided(warden_rose)
        )
        gate_pass(stale, GatePass.Status.EXPIRED, at(-3, 10, 30), at(-3, 16))

        # Appointments in every state.
        def appointment(student, doctor, status, reason, when, **extra):
            return AppointmentRequest.objects.create(
                student=student,
                doctor=doctors[doctor],
                status=status,
                reason=reason,
                preferred_time=when,
                **extra,
            )

        appointment(ayesha, "dr.amna", "REQUESTED", "Sore throat for two days", at(1, 11))
        appointment(
            mahnoor,
            "dr.farah",
            "ACCEPTED",
            "Follow-up consultation",
            at(1, 16),
            doctor_response="See you at 4 pm in room 2.",
            responded_at=now,
        )
        appointment(
            zoya,
            "dr.zainab",
            "DEFERRED",
            "Recurring headaches",
            at(0, 19),
            doctor_response="Fully booked today, please choose tomorrow evening.",
            responded_at=now,
        )
        appointment(
            hira,
            "dr.amna",
            "REDIRECTED",
            "Twisted ankle during sports",
            at(0, 12),
            doctor_response="Please come to the MC in person so we can examine it.",
            responded_at=now,
        )
        night = appointment(
            sana,
            "dr.farah",
            "REQUESTED",
            "High fever since evening",
            at(0, 22, 30),
            is_after_curfew=True,
        )
        CurfewVisitAlert.objects.create(appointment=night, warden=warden_jasmine)

        # A few in-app notifications (simulated delivery).
        Notification.objects.bulk_create(
            [
                Notification(
                    recipient=mahnoor.user,
                    kind="EXIT_STATUS",
                    title="Exit request approved",
                    message="Your request to visit Topi bazaar was approved. Your pass is ready.",
                ),
                Notification(
                    recipient=iqra.user,
                    kind="EXIT_STATUS",
                    title="Exit request rejected",
                    message="Your request to visit Swabi was rejected. See the warden's remark.",
                ),
                Notification(
                    recipient=warden_jasmine.user,
                    kind="CURFEW_ALERT",
                    title="After-curfew MC visit",
                    message="Sana Javed (J-115) needs to visit the Medical Center after curfew.",
                ),
                Notification(
                    recipient=doctors["dr.farah"].user,
                    kind="APPOINTMENT_STATUS",
                    title="New after-curfew request",
                    message="A student has requested an appointment for tonight.",
                ),
            ]
        )

        EmergencyNotice.objects.create(
            title="In an emergency, don't wait for the app",
            body=(
                "Go straight to the Medical Center or ask hostel staff to arrange "
                "ambulance support immediately. Appointment requests here are not "
                "monitored for urgent care."
            ),
            created_by=admin,
        )

        return [f"/guardian/confirm/{raw_token}  (Hira's exit request, valid 24 h)"]

    # ----------------------------------------------------------------- report

    def _report(self, guardian_links: list[str]):
        rows = User.objects.filter(email__endswith=f"@{DEMO_DOMAIN}").order_by("role", "email")
        self.stdout.write(
            self.style.SUCCESS("\nDemo data created. Accounts (password = DEMO_USER_PASSWORD):")
        )
        for user in rows:
            self.stdout.write(f"  {user.role:<14} {user.email}")
        self.stdout.write("\nGuardian confirmation link(s) for demos:")
        for link in guardian_links:
            self.stdout.write(f"  {link}")
