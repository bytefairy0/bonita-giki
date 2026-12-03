# Bonita GIKI — Database Schema

PostgreSQL schema produced by the Django models in `backend/*/models.py` (Phase 3).
It implements the team's ER diagram (`docs/diagrams/GIKI_for_Women_ER_Diagram.mdj`), with the
changes listed in section 4.

## 1. ER diagram

```mermaid
erDiagram
    USER ||--o| STUDENT_PROFILE : "is a"
    USER ||--o| WARDEN_PROFILE : "is a"
    USER ||--o| GATE_SECURITY_PROFILE : "is a"
    USER ||--o| DOCTOR_PROFILE : "is a"
    USER ||--o{ NOTIFICATION : receives
    USER |o--o{ AUDIT_LOG : performs

    HOSTEL ||--o{ STUDENT_PROFILE : houses
    HOSTEL ||--o{ WARDEN_PROFILE : "managed by"

    STUDENT_PROFILE ||--|{ GUARDIAN : has
    STUDENT_PROFILE ||--o{ EXIT_REQUEST : submits
    STUDENT_PROFILE ||--o{ APPOINTMENT_REQUEST : requests

    WARDEN_PROFILE |o--o{ EXIT_REQUEST : reviews
    WARDEN_PROFILE ||--o{ CURFEW_VISIT_ALERT : receives

    EXIT_REQUEST ||--o{ GUARDIAN_CONFIRMATION : requires
    GUARDIAN ||--o{ GUARDIAN_CONFIRMATION : gives
    EXIT_REQUEST ||--o| GATE_PASS : generates
    GATE_PASS ||--o{ MOVEMENT_LOG : "recorded in (max 1 EXIT + 1 RETURN)"
    GATE_SECURITY_PROFILE ||--o{ MOVEMENT_LOG : records

    DOCTOR_PROFILE ||--o{ AVAILABILITY_SLOT : has
    DOCTOR_PROFILE ||--o{ APPOINTMENT_REQUEST : handles
    APPOINTMENT_REQUEST ||--o| CURFEW_VISIT_ALERT : triggers

    USER {
        bigint id PK
        string email UK
        string role "STUDENT|WARDEN|GATE_SECURITY|DOCTOR|ADMIN"
        string password "hashed (PBKDF2)"
    }
    HOSTEL {
        bigint id PK
        string name UK
        time curfew_time
    }
    STUDENT_PROFILE {
        bigint user_id PK,FK
        bigint hostel_id FK
        string registration_no UK "7 digits"
        string room_no
    }
    WARDEN_PROFILE {
        bigint user_id PK,FK
        bigint hostel_id FK
        bool is_on_duty
    }
    GATE_SECURITY_PROFILE {
        bigint user_id PK,FK
        string gate_name
    }
    DOCTOR_PROFILE {
        bigint user_id PK,FK
        string specialty
        bool is_available_now
    }
    GUARDIAN {
        bigint id PK
        bigint student_id FK
        string relation
        string email
        smallint contact_priority "unique per student, >= 1"
    }
    EXIT_REQUEST {
        bigint id PK
        bigint student_id FK
        bigint reviewed_by_id FK "nullable"
        string destination
        datetime departure_time
        datetime expected_return_time "> departure_time"
        string status
        bool requires_guardian_confirmation
        datetime reviewed_at "required when APPROVED/REJECTED"
    }
    GUARDIAN_CONFIRMATION {
        bigint id PK
        bigint exit_request_id FK
        bigint guardian_id FK
        string token_hash UK "SHA-256, raw token never stored"
        datetime expires_at
        string status "one PENDING per request"
    }
    GATE_PASS {
        bigint id PK
        bigint exit_request_id FK,UK
        string token UK "random 256-bit"
        string short_code UK "manual fallback"
        datetime valid_from
        datetime valid_until "> valid_from"
        string status "ACTIVE|EXITED|RETURNED|EXPIRED|REVOKED"
    }
    MOVEMENT_LOG {
        bigint id PK
        bigint gate_pass_id FK
        bigint recorded_by_id FK
        string direction "EXIT|RETURN, unique per pass"
        string method "SCAN|MANUAL"
        datetime recorded_at
    }
    AVAILABILITY_SLOT {
        bigint id PK
        bigint doctor_id FK
        smallint day_of_week "0-6"
        time start_time
        time end_time "> start_time"
    }
    APPOINTMENT_REQUEST {
        bigint id PK
        bigint student_id FK
        bigint doctor_id FK
        string reason "health data"
        datetime preferred_time
        bool is_after_curfew
        string status
        string doctor_response "health data"
        datetime responded_at "required once decided"
    }
    CURFEW_VISIT_ALERT {
        bigint id PK
        bigint appointment_id FK,UK
        bigint warden_id FK
        datetime acknowledged_at "no reason stored"
    }
    NOTIFICATION {
        bigint id PK
        bigint recipient_id FK
        string kind
        string channel "IN_APP|EMAIL_SIMULATED"
        datetime read_at
    }
    AUDIT_LOG {
        bigint id PK
        bigint actor_id FK "nullable"
        string action
        string target_type
        string target_id
        json metadata "no health data"
    }
    EMERGENCY_NOTICE {
        bigint id PK
        string title
        string body
        bool is_active
    }
```

## 2. How the relationships work

**People.** `User` is the login identity (email + hashed password + one `role`). Each role with
its own data has a profile that **uses the user's id as its primary key**, so a user has at most
one profile of each kind. A profile also refuses to attach to a user with the wrong role.
Requests point at *profiles*, not users, so an exit request can only ever belong to a student.
`ADMIN` has no profile. Guardians are **not** users: they are contacts owned by a student and
take part only through one-time links.

**Exit flow.**
1. A `StudentProfile` submits `ExitRequest`s.
2. If confirmation is required, a `GuardianConfirmation` is created for one of the student's
   `Guardian`s. The link token is random, and only its SHA-256 hash is stored.
3. A `WardenProfile` decides (`reviewed_by`, `reviewed_at`).
4. Approval creates exactly one `GatePass`.
5. Gate staff record **one EXIT and one RETURN** `MovementLog` row per pass at most. The database
   enforces this with a unique constraint, which is what rejects duplicate scans.

**Healthcare flow.**
- `DoctorProfile`s have weekly `AvailabilitySlot`s.
- A student's `AppointmentRequest` goes to one doctor.
- If it's after curfew, one `CurfewVisitAlert` goes to an on-duty warden of the student's hostel.
  The alert table has **no reason column**, so health details cannot reach wardens through it.

**Supporting tables.** `Notification` rows are in-app messages per user; email is only
simulated. `AuditLog` is append-only: a PostgreSQL trigger rejects UPDATE and DELETE, except
clearing `actor` when an account is removed. `EmergencyNotice` holds the admin-editable text
shown on healthcare screens.

**Deletion rules.** Requests, passes, movements and alerts use `PROTECT`: you cannot delete a
student, warden, doctor or guard who has history. Deleting a user removes their profile, their
guardians and their notifications. Audit entries survive with `actor = NULL`.

## 3. Constraints enforced by PostgreSQL (not just Python)

| Table | Rule |
|---|---|
| user | role ∈ allowed roles · email unique |
| guardian | relation ∈ allowed set · priority ≥ 1 · (student, priority) unique |
| exit_request | status valid · return > departure · APPROVED/REJECTED ⇒ reviewer and time set |
| guardian_confirmation | status valid · expires > created · CONFIRMED/DECLINED ⇒ responded_at · ≤ 1 PENDING per request · token_hash unique |
| gate_pass | one per request · token and short code unique · valid_until > valid_from · status valid |
| movement_log | (pass, direction) unique · direction and method valid |
| availability_slot | end > start · weekday 0–6 · (doctor, day, start) unique |
| appointment_request | status valid · decided ⇒ responded_at |
| curfew_visit_alert | one per appointment |
| audit_log | append-only trigger |

Indexes back the common queries: a student's recent requests, the warden queue (status, created),
a doctor's open requests, passes by status/validity, unread notifications, and audit lookups by
target and actor.

## 4. Differences from the original ER diagram (and why)

| Original | Now | Reason |
|---|---|---|
| `GATE_LOGS`: one row with `exit_time` + nullable `return_time` | `MovementLog`: one row per event, unique (pass, direction) | The database itself rejects duplicate exits or returns, and every event records its own guard and method |
| `PassStatus` ACTIVE/USED/… | ACTIVE → EXITED → RETURNED (+ EXPIRED/REVOKED) | A single "USED" state couldn't express "out, not yet back" (decision D6) |
| `GATE_PASSES.signature` column | Signature computed with HMAC from SECRET_KEY | Derived data isn't stored. A database leak alone can't forge passes (decision D5) |
| `GATE_PASSES.pass_code` | `token` (QR) + `short_code` (manual entry) | The scope requires a manual fallback at the gate |
| `GUARDIAN_CONFIRMATIONS.token` | `token_hash` | A leaked database can't be used to confirm requests |
| `CURFEW_VISIT_ALERTS.is_acknowledged` | Derived from `acknowledged_at` | Avoids storing duplicate information |
| `NOTIFICATIONS.is_delivered` | `read_at` + `channel` | In-app delivery is immediate; "read" is the useful state |
| `AppointmentStatus` PENDING | REQUESTED (+ CANCELLED) | Matches sequence diagram SD3; students can withdraw a request |
| `ExitRequest` | + `requires_guardian_confirmation`, `reviewed_at` | Decision D4 (rule-based confirmation) and the decision audit |
| `WARDENS.is_available` | `is_on_duty` | Says what it controls: who receives after-curfew alerts |
| No ADMIN role | `ADMIN` role, no profile | Decision D2 |
| — | `EmergencyNotice` | Scope F7: editable emergency text |
| `AUDIT_LOGS.target_id` integer | string + `metadata` JSON | Can reference any table; extra context without schema changes |

## 5. Demo data

`python manage.py seed_demo` (add `--reset` to recreate) creates two hostels, an admin, two
wardens, two gate guards, three doctors with schedules, six students with guardians, exit
requests in every status, passes in every state, appointments in every state, one after-curfew
alert and a few notifications. All of it is synthetic. Accounts use `@demo.bonita.test` and the
password in `DEMO_USER_PASSWORD`.
