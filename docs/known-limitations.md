# Known limitations

Bonita GIKI is an academic prototype. These limits are deliberate or accepted for that scope;
none of them hides a failing test.

## Scope and data

- **Synthetic data only.** No connection to GIKI systems, real identities or medical records.
- **Notifications are simulated.** Guardian "emails" are printed in the Django console, and other
  notifications are in-app only. No SMS or real email is sent.
- **The guardian rule is a configurable assumption** (overnight, after curfew, or longer than 8
  hours), because GIKI's actual policy was not available. Change it in `settings.EXITS`.
- **No real consultations.** Appointment requests are a scheduling workflow only, and the app
  says urgent cases must go to the Medical Center in person.

## Functional

- No "resend guardian link"; when a link expires, the warden uses the recorded override.
- A deferred appointment can't be rescheduled; the student sends a new request.
- One curfew end time (06:00) for all hostels; curfew start is per hostel.
- Times display in the browser's time zone. Campus and server use Asia/Karachi, so they agree on
  campus, but not for a browser set to another zone.
- Notifications refresh every 60 seconds (polling, no websockets).
- Search is minimal: warden queue search, filters and tabs (decision D11). No full-text search.
- No PWA or offline mode (decision D11).
- Admin statistics and the audit log are on-screen only, with no export.
- User, hostel and demo-data management happens in the Django admin, not in the app.

## Technical

- **Camera scanning needs HTTPS** (or `localhost`). Over plain `http://` on a phone, the camera is
  unavailable, but typing the short code works.
- **Rotating `DJANGO_SECRET_KEY` invalidates every issued QR pass** (they are HMAC-signed) and
  all sessions.
- **Guardian link tokens appear in URLs**, so they can appear in web-server access logs. They are
  single-use, expire after 24 hours, and only their hash is stored. `Referrer-Policy: same-origin`
  stops them leaking to other sites.
- **Rate limits use Django's local-memory cache**, which is per process. With several gunicorn
  workers each has its own counter, so the effective login limit is a multiple of 10 per minute.
  A shared cache (Redis) would fix this; it was not added, to keep the stack small.
- **The Django admin login is not rate-limited** (only the app's `/api/auth/login/` is). It is
  restricted to ADMIN-role accounts.
- **The main JS bundle is 720 kB (227 kB gzipped).** This is above Vite's 500 kB advisory but
  acceptable for the prototype. Sign-in, dashboards and the QR decoder are already split into
  separate chunks.
- **The accounts migration has an auto-generated name** (`0001_initial` plus an auto-named
  second migration). It was left as is, because renaming applied migrations is riskier than the
  cosmetic gain.
- **The end-to-end tests share the development database** and re-seed it on every run. The gate
  journey only runs in daytime (07:00–19:59 campus time).
- **Only Chromium is tested end to end**; Firefox and Safari were not checked.
