# Bonita GIKI — API Plan

Base path: `/api/`. Auth: Django session cookie + CSRF header (`X-CSRFToken`).
Every error uses the shape `{"error": {"code", "message", "fields?"}}`.

**Rule (CLAUDE.md §7):** before an endpoint is implemented, add its full contract below: method,
URL, roles, request body, response, validation and errors. Then link the tests that cover it.

## Implemented

| Method | URL | Roles | Notes | Tests |
|---|---|---|---|---|
| GET | `/api/health/` | public | `{"status","database"}` · 503 if DB down | `core/tests/test_setup.py` |
| GET | `/api/auth/csrf/` | public | Sets the `csrftoken` cookie | `accounts/tests/test_auth_api.py` |
| POST | `/api/auth/login/` | public (CSRF required) | See contract below | `accounts/tests/test_auth_api.py` |
| POST | `/api/auth/logout/` | any signed-in | See contract below | `accounts/tests/test_auth_api.py` |
| GET | `/api/auth/me/` | public (`null` for visitors) | See contract below | `accounts/tests/test_auth_api.py` |
| GET, POST | `/api/exit-requests/` | STUDENT (own; POST) · WARDEN (own hostel) | Phase 5 contracts below | `exits/tests/test_api_requests.py` |
| GET | `/api/exit-requests/{id}/` | owner STUDENT · WARDEN (own hostel) | | `exits/tests/test_api_requests.py` |
| POST | `/api/exit-requests/{id}/cancel/` | owner STUDENT | | `exits/tests/test_api_requests.py` |
| POST | `/api/exit-requests/{id}/decision/` | WARDEN (own hostel) | | `exits/tests/test_api_decisions.py` |
| GET | `/api/exit-requests/{id}/gate-pass/` | owner STUDENT | | `exits/tests/test_api_decisions.py` |
| GET, POST | `/api/guardian-confirmations/{token}/` | public (link token) | | `exits/tests/test_api_decisions.py` |
| POST | `/api/gate-passes/verify/` | GATE_SECURITY | | `exits/tests/test_api_gate.py` |
| POST | `/api/gate-passes/{short_code}/exit/` · `/return/` | GATE_SECURITY | | `exits/tests/test_api_gate.py` |
| GET | `/api/gate-passes/movements/` | GATE_SECURITY | | `exits/tests/test_api_gate.py` |
| GET | `/api/doctors/` · `/api/doctors/{id}/` | any signed-in | Phase 6 contracts below | `healthcare/tests/test_api_directory.py` |
| GET, PATCH | `/api/doctors/me/` | DOCTOR | | `healthcare/tests/test_api_directory.py` |
| PUT | `/api/doctors/me/availability/` | DOCTOR | | `healthcare/tests/test_api_directory.py` |
| GET, POST | `/api/appointments/` | STUDENT (own; POST) · DOCTOR (addressed) | | `healthcare/tests/test_api_appointments.py` |
| GET | `/api/appointments/{id}/` | owner STUDENT · addressed DOCTOR | | `healthcare/tests/test_api_appointments.py` |
| POST | `/api/appointments/{id}/decision/` | addressed DOCTOR | | `healthcare/tests/test_api_appointments.py` |
| POST | `/api/appointments/{id}/cancel/` | owner STUDENT | | `healthcare/tests/test_api_appointments.py` |
| GET | `/api/curfew-alerts/` | WARDEN (own hostel) | | `healthcare/tests/test_api_appointments.py` |
| POST | `/api/curfew-alerts/{id}/acknowledge/` | WARDEN (own hostel) | | `healthcare/tests/test_api_appointments.py` |
| GET | `/api/notifications/` · `/unread-count/` | any signed-in (own) | Phase 7 contracts below | `notifications/tests/test_api.py` |
| POST | `/api/notifications/{id}/read/` · `/read-all/` | any signed-in (own) | | `notifications/tests/test_api.py` |
| GET, PUT | `/api/emergency-notice/` | public (GET) · ADMIN (PUT) | | `notifications/tests/test_api.py` |
| GET | `/api/manage/stats/` | ADMIN | | `core/tests/test_manage_api.py` |
| GET | `/api/manage/audit-log/` | ADMIN | | `core/tests/test_manage_api.py` |

### Authentication contracts (Phase 4)

**`GET /api/auth/csrf/`**
- Roles: public.
- Response `204 No Content` and sets the `csrftoken` cookie. The SPA calls this once on load. Every later unsafe request (POST/PUT/PATCH/DELETE) sends the cookie value in `X-CSRFToken`.

**`POST /api/auth/login/`**
- Roles: public. **CSRF is enforced even though the caller is anonymous**, to prevent login-CSRF.
- Request: `{"email": string, "password": string}`. Email is case-insensitive.
- `200 OK`: the current-user body (same as `/me/`). The session cookie is set and the session id rotated.
- `400 invalid`: missing or malformed fields, with `fields` populated.
- `400 invalid_credentials`: wrong email or password, or an inactive account. One generic message, so attackers can't discover which emails exist.
- `403 permission_denied`: CSRF token missing or invalid.
- `429 throttled`: more than 10 attempts per minute from one client.
- Audit: `auth.login` on success.

**`POST /api/auth/logout/`**
- Roles: any signed-in (CSRF required).
- `204 No Content`; the session is flushed.
- `403 not_authenticated`: not signed in.
- Audit: `auth.logout`.

**`GET /api/auth/me/`**
- Roles: public; visitors get `null`.
- `200 OK`: `{"id","email","first_name","last_name","full_name","role","profile"}`. `profile` depends on the role:
  - STUDENT: `{registration_no, room_no, hostel}`
  - WARDEN: `{hostel, is_on_duty}`
  - GATE_SECURITY: `{gate_name}`
  - DOCTOR: `{specialty, is_available_now}`
  - ADMIN: `null`
- `200 null`: no valid session (a visitor). The SPA treats this as signed out. *(Changed in Phase 8;
  it was `403 not_authenticated`, which showed up as a console error on every visit.)*

Sessions last 12 hours (`SESSION_COOKIE_AGE`) and the cookie is HttpOnly. No tokens are kept in browser storage (decision D3).

### Exit assistance contracts (Phase 5)

Roles not listed get `403`. Rows outside the caller's scope (another student's request, another
hostel) get `404`, so their existence is not revealed. State conflicts return `409` with a
specific `code`.

**Exit request object** (returned by list, detail, create, cancel and decision):
`{id, student{id, full_name, registration_no, room_no, hostel}, reason, destination,
departure_time, expected_return_time, status, status_label, requires_guardian_confirmation,
guardian_reasons[], guardian_confirmation{status, relation, responded_at, expires_at}|null,
reviewed_by{id, full_name, role}|null, reviewed_at, warden_remarks,
gate_pass{status, status_label, valid_from, valid_until, exited_at, returned_at}|null,
is_overdue, created_at}`.
`status` ∈ `PENDING_GUARDIAN, PENDING_WARDEN, APPROVED, REJECTED, CANCELLED, COMPLETED`.
The QR payload and short code are **not** in this object.

**`GET /api/exit-requests/`**
- STUDENT: own requests. WARDEN: requests from students of the warden's hostel. Newest first, paginated
  (`{count, next, previous, results}`).
- Query: `status=A,B` (unknown values ignored; pending-only filters sort oldest first),
  `out=true` (pass status `EXITED`), `q=` (warden only: name, registration number prefix or destination).

**`POST /api/exit-requests/`** (STUDENT)
- Body: `{reason (3–255), destination (1–100), departure_time, expected_return_time}` (ISO 8601).
- Validation: departure not in the past (5 min grace) and ≤ 30 days ahead; return after departure; trip ≤ 7 days.
- `201`: the exit request object. `status` is `PENDING_GUARDIAN` if the guardian rule applies and a
  guardian is on file, otherwise `PENDING_WARDEN`. Status fields sent by the client are ignored.
- `409 overlapping_request`: the student already has an open request overlapping this time.
- Side effects: a guardian link is emailed (simulated, console only) and the student is notified; or the hostel's wardens are notified.
- **Guardian rule (decision D4)**, configured in `settings.EXITS`: confirmation is required if the trip
  is overnight (returns on a later date), returns after the hostel curfew, or lasts longer than
  `EXITS_GUARDIAN_MAX_HOURS` (default 8). Each condition can be switched off.

**`POST /api/exit-requests/{id}/cancel/`** (owner STUDENT)
- Allowed while pending, or approved and the pass is unused (the pass becomes `REVOKED`). An open
  guardian link is closed.
- `200`: the updated object. `409 not_cancellable` after leaving campus or once decided otherwise.

**`POST /api/exit-requests/{id}/decision/`** (WARDEN of the student's hostel)
- Body: `{decision: "APPROVE"|"REJECT", remarks?: string ≤255, override_guardian?: bool}`.
- `remarks` (≥ 3 chars) is required to reject, and to approve with `override_guardian`.
- Allowed from `PENDING_WARDEN` or `PENDING_GUARDIAN` (a rejection or an override can be made while a guardian has not answered).
- Approving a request that needs guardian confirmation without a `CONFIRMED` answer (none,
  declined or expired) → `409 guardian_confirmation_required`, unless `override_guardian` is true.
- `409 not_pending`: already decided or cancelled. `409 request_out_of_date`: return time has passed.
- On approval a gate pass is issued: valid from 30 min before departure until the expected return time.
- Audit: `exit_request.approved|rejected` (`guardian_override` flag), `gate_pass.issued`. Student is notified.

**`GET /api/exit-requests/{id}/gate-pass/`** (owner STUDENT only; wardens get 403)
- `200`: `{short_code, qr_payload, valid_from, valid_until, status, status_label}`. `qr_payload` is
  `"<random token>:<HMAC signature>"` and contains no personal data.
- `404 no_gate_pass`: not approved.

**`GET /api/guardian-confirmations/{token}/`** (public; throttled 30/min)
- `200`: `{student_first_name, hostel, destination, departure_time, expected_return_time, status,
  expires_at, can_respond}`. The reason and registration number are not shown.
- `404 link_not_found`.

**`POST /api/guardian-confirmations/{token}/`** (public, CSRF header required)
- Body: `{decision: "CONFIRM"|"DECLINE"}`. `200`: `{status}`.
- Either answer moves the request to `PENDING_WARDEN`; a decline means the warden can only approve with an override.
- `409 already_answered` (links are single-use), `409 request_closed` (cancelled or already decided), `410 link_expired` (24 h).
- Audit: `guardian.confirmed|declined` with no actor.

**`POST /api/gate-passes/verify/`** (GATE_SECURITY; throttled 120/min) — read-only lookup
- Body: `{code}`: either the scanned QR payload or the short code (case, spaces and the dash are forgiven).
- `200`: `{short_code, status, status_label, valid_from, valid_until, student{full_name,
  registration_no, hostel}, destination, departure_time, expected_return_time, exited_at,
  returned_at, is_overdue, allowed_action: "EXIT"|"RETURN"|null, blocked: {code, message}|null}`.
  **No reason or medical data.**
- `409 invalid_pass`: signature check failed (altered or fake QR). `404 pass_not_found`.
  Both are audited as `gate_pass.lookup_failed`.

**`POST /api/gate-passes/{short_code}/exit/`** and **`/return/`** (GATE_SECURITY)
- Body: `{method: "SCAN"|"MANUAL"}`.
- `201`: `{id, direction, direction_label, method, recorded_at, short_code, student_name, registration_no, is_late}`.
- Exit needs an `ACTIVE` pass of an approved request inside its window. Return needs a recorded exit;
  it is **never refused for lateness** (`is_late: true` instead) so nobody is locked out.
- `409` codes: `already_exited`, `not_exited`, `already_returned`, `pass_used`, `pass_expired`,
  `pass_not_yet_valid`, `pass_revoked`, `request_not_approved`. `404 pass_not_found`.
- The pass row is locked (`SELECT … FOR UPDATE`) and the database allows one EXIT and one RETURN per
  pass, so simultaneous scans record exactly one movement.
- Audit: `gate_pass.exit|return` (method, late) and `gate_pass.refused` (attempt, code).

**`GET /api/gate-passes/movements/`** (GATE_SECURITY): the last 24 hours of movements, newest first, paginated.

### Healthcare contracts (Phase 6)

**Privacy (scope O5, F9, F11).** Appointment reasons and doctor responses are health data. Only the
student who asked and the doctor addressed can read an appointment. WARDEN, GATE_SECURITY and ADMIN get
`403` on every `/api/appointments/` endpoint. Reasons and responses never appear in the audit log or in
notifications; wardens see after-curfew alerts that have no reason or doctor fields.

**Doctor object:** `{id, name, specialty, is_available_now, on_duty_now, availability_slots[{id,
day_of_week (0=Mon…6=Sun), day_name, start_time, end_time}]}`. `is_available_now` is the doctor's own
toggle; `on_duty_now` means "inside a weekly slot right now". No email or phone.

**`GET /api/doctors/`** (any signed-in; not paginated). Query: `available=true`, `specialty=` (case-insensitive).
Inactive accounts are hidden. **`GET /api/doctors/{id}/`**: one doctor, `404` if unknown or inactive.

**`GET /api/doctors/me/`**, **`PATCH /api/doctors/me/`** (DOCTOR): body `{is_available_now: bool}` →
the doctor object. Audit `doctor.status_changed`.

**`PUT /api/doctors/me/availability/`** (DOCTOR): body `{slots: [{day_of_week, start_time, end_time}]}`
(≤ 28) replaces the whole weekly schedule in one transaction. `400` if a slot ends before it starts, the
weekday is outside 0–6, or two slots overlap on the same day (nothing is changed). `200`: the new slots,
sorted. Audit `doctor.availability_updated`.

**Appointment object:** `{id, student{id, full_name, registration_no, hostel, room_no}, doctor{id, name,
specialty}, reason, preferred_time, is_after_curfew, status, status_label, doctor_response,
responded_at, created_at}`. `status` ∈ `REQUESTED, ACCEPTED, DEFERRED, REDIRECTED, CANCELLED`.

**`GET /api/appointments/`**: STUDENT: own, newest first. DOCTOR: addressed to them. Query
`status=A,B`, `after_curfew=true`. A doctor's `status=REQUESTED` inbox is sorted soonest first.

**`POST /api/appointments/`** (STUDENT; throttled 20/hour)
- Body: `{doctor_id, reason (5–500), preferred_time}`. The time must be in the future and ≤ 14 days ahead.
- `400` field errors, including an unknown or inactive `doctor_id`.
- `409 doctor_unavailable`: the time is outside the doctor's weekly schedule, unless the doctor is
  marked available now and the time is within the next 3 hours.
- `409 duplicate_request`: a request to the same doctor is already waiting. `409 too_many_requests`: 3 upcoming open requests.
- `201`: the appointment object. `is_after_curfew` is computed by the server: the time is at or after
  the student's hostel curfew, or before 06:00.
- Side effects: the doctor is notified. **After curfew:** a `CurfewVisitAlert` is assigned to an on-duty
  warden of the student's hostel (any warden of that hostel if none is on duty), and the on-duty wardens
  get an in-app notification with the student's name, room and time only.
- Settings: `settings.HEALTHCARE`.

**`POST /api/appointments/{id}/decision/`** (the addressed DOCTOR)
- Body: `{decision: "ACCEPT"|"DEFER"|"REDIRECT", response?: string ≤500}`; `response` (≥ 3 chars) is
  required to defer or redirect. REDIRECT means "come to the MC in person" (decision D7).
- Only from `REQUESTED`: `409 not_pending` otherwise. Other doctors get `404`, students `403`.
- The student is notified (title only). Audit `appointment.accepted|deferred|redirected`.

**`POST /api/appointments/{id}/cancel/`** (owner STUDENT): from `REQUESTED` or `ACCEPTED`; `409 not_cancellable` otherwise. The doctor is notified.

**`GET /api/curfew-alerts/`** (WARDEN; paginated): alerts for students of the warden's hostel, newest first.
`open=true` hides acknowledged ones. Row: `{id, student_name, registration_no, room_no, visit_time,
created_at, acknowledged_at, is_acknowledged, visit_cancelled}`.

**`POST /api/curfew-alerts/{id}/acknowledge/`** (WARDEN of that hostel): idempotent; `404` for other hostels. Audit `curfew_alert.acknowledged` (first time only).

### Supporting features contracts (Phase 7)

**Notifications** are in-app records only (simulated delivery, risk R11). They never contain appointment
reasons, doctor replies or exit reasons.

- **`GET /api/notifications/`** (own; paginated, newest first). Query `unread=true`. Row: `{id, kind,
  channel, title, message, link, created_at, read_at, is_read}`. `link` is an in-app path or empty.
- **`GET /api/notifications/unread-count/`** → `{unread}`.
- **`POST /api/notifications/{id}/read/`** → the notification (idempotent; `404` for someone else's).
- **`POST /api/notifications/read-all/`** → `{marked_read}`.

**Emergency notice (F7)**
- **`GET /api/emergency-notice/`** (public): `{id, title, body, updated_at}` or `null`. The SPA falls back
  to built-in text when it is `null` or unreachable, so the notice never disappears.
- **`PUT /api/emergency-notice/`** (ADMIN, CSRF): `{title (5–120), body (20–500)}` replaces the active
  notice (the old one is kept, inactive). Audit `emergency_notice.updated`.

**Administrator (ADMIN only; everyone else `403`)**
- **`GET /api/manage/stats/`**: `{generated_at, users_by_role{}, exit_requests_by_status{},
  students_out_now, students_overdue, appointments_by_status{}, curfew_alerts_open,
  audit_events_last_24h}`. Counts only: no names, reasons or medical data.
- **`GET /api/manage/audit-log/`** (paginated, newest first): `{id, created_at, actor{id, email,
  role}|null, action, target_type, target_id, metadata}`. Query `action=` (exact, or a prefix such as
  `exit_request`) and `actor=` (email contains). **Each call is itself audited** as `audit_log.viewed`,
  with the filters used.

All planned endpoints are now implemented. New endpoints get a contract here before they are built.

Permission classes live in `backend/core/permissions.py` (`IsStudent`, `IsWarden`,
`IsGateSecurity`, `IsDoctor`, `IsAdminRole`, `role_required(...)`). Row-level scoping (own
requests, own hostel) is done by filtering querysets in each view.
