# Test report (Phase 8, final QA)

Run on 2 December 2026 on the development machine (Linux, Python 3.14.10, Node 22.23.5,
PostgreSQL 17 in Docker, Chromium via Playwright 1.65). Every number below comes from commands
that were actually executed and whose output was checked.

## Summary

| Check | Command | Result |
|---|---|---|
| Backend tests | `pytest` | **313 passed**, 0 failed |
| Backend coverage | `coverage run -m pytest` (migrations, tests, settings shims excluded) | **97%** statements |
| Frontend unit and component tests | `npm test` | **164 passed** in 18 files |
| Frontend coverage | `vitest run --coverage` | 82% statements · 77% branches · 86% lines |
| End-to-end (real Django + PostgreSQL + production build) | `npm run test:e2e` | **23 passed** |
| Accessibility (axe-core, WCAG 2.1 A/AA) | in Vitest (jsdom) and Playwright (real Chromium) | 0 violations on 25 pages × 2 viewports |
| Responsive | Playwright at 375×812 and 1280×800 | no horizontal scrolling on any of the 25 pages |
| Lint and format | `ruff check`, `ruff format --check`, `oxlint` | clean |
| Types | `tsc -b` (strict) | clean |
| Migrations | `makemigrations --check` | in sync |
| Database consistency | `manage.py check_consistency` | consistent |
| Dependencies | `pip-audit`, `npm audit` | 0 known vulnerabilities (after the DRF upgrade below) |
| Deployment settings | `check --deploy --settings=config.settings.prod` | only W005/W021 (HSTS opt-ins, off on purpose); clean when enabled |
| Production build | `npm run build` | OK (main bundle 720 kB, 227 kB gzipped) |

## What the tests cover

**Authentication.** Sign-in for every role, case-insensitive email, one generic error for
wrong or inactive accounts, CSRF required for sign-in and sign-out, rate limiting (including the
forged `X-Forwarded-For` case below), session-fixation defence, sign-out ends the session, and
`?next=` redirects (only safe, same-role paths are honoured).

**Role permissions and privacy (scope O5).** Every endpoint is tested against the roles that
must be refused. Students see only their own exit requests and appointments. Wardens see only
their hostel. Doctors see only requests addressed to them. Wardens, gate staff and admins get
`403` on all appointment endpoints. Gate pages never show trip reasons. Appointment reasons never
appear in notifications, warden alerts or the audit log. These are checked in API tests, in the UI
tests, and live in the end-to-end suite.

**Exit lifecycle.** Submission validation; overlap refusal; the guardian rule (overnight,
after-curfew, longer than 8 hours); guardian links (single use, expiry, closed after cancellation);
warden approve/reject; override only with a remark; pass issue and window; the QR signature
(altered codes rejected); exit then return; duplicate exit and return refused; return without
exit refused; expired, revoked and not-yet-valid passes; late returns recorded and flagged;
cancellation revoking an unused pass.

**Healthcare.** Directory and schedules; "available now"; weekly schedule replacement (overlaps
refused, nothing changed on error); appointment validation (unknown or unavailable doctor,
duplicates, too many open); after-curfew detection and routing to the on-duty warden (with
fallback); accept/defer/redirect transitions (one-way); cancellation; alert acknowledgement.

**Concurrency.** Real two-thread tests on PostgreSQL. Two simultaneous gate scans record
exactly one exit. Two simultaneous warden decisions, or two doctor answers, produce exactly one
outcome.

**Notifications, emergency notice, admin.** Inbox scoping, unread counts, mark read; notice
public read and admin-only write, with fallback text if the server fails; admin statistics are
counts only; viewing the audit log is itself audited.

**Database consistency.** `core/consistency.py` checks cross-table rules: pass state vs.
movements vs. request status, guardian links, alert routing, role profiles. Tests prove that
every workflow leaves the database consistent and that each rule catches a planted problem.

**Mutation checks.** In phases 5–8, key safeguards were deliberately broken, one at a time
(about 30 in total: row locks, role filters, hostel scoping, guardian rule, privacy of reasons,
schedule overlap, notice permissions, and more), and the tests were confirmed to fail before the
code was restored.

## Defects found and fixed in Phase 8

| # | Found by | Problem | Fix |
|---|---|---|---|
| 1 | `pip-audit` | Django REST Framework 3.16.1 had 5 known vulnerabilities, two of them request-body memory exhaustion reachable without signing in | Upgraded to 3.18.3; `pip-audit` added to dev tools |
| 2 | Review while building E2E | **Login rate limit could be bypassed** by sending a different `X-Forwarded-For` on each attempt (DRF trusts it when `NUM_PROXIES` is unset) | `NUM_PROXIES=0` in dev, `1` in production; regression test added (it failed before the fix) |
| 3 | Review | `wsgi.py`/`asgi.py` defaulted to the dev settings, where `DEBUG` defaults on | Server entry points default to `config.settings.prod` |
| 4 | `check --deploy` | No production settings (HTTPS, secure cookies, HSTS) | New `config/settings/prod.py` |
| 5 | Browser console check | `GET /api/auth/me/` answered 403 for every visitor, logging a console error | Now `200 null` for visitors (contract updated) |
| 6 | Playwright + axe (real browser) | Inactive tabs failed colour contrast; scrollable tables not keyboard-reachable; accessible names not matching visible labels (WCAG 2.5.3) | Tab text colour (5.4:1); focusable table regions; labels rewritten |

## Not covered by automated tests

- **Camera scanning.** The QR decoding path (jsQR on camera frames) needs a real camera. The
  verify page's typed-code path, which shares the server verification, is fully tested; the QR
  payload format is unit-tested on the server.
- **Real email/SMS.** Delivery is simulated by design (console email, in-app notifications).
- **Load and performance.** Only functional concurrency was tested, not throughput.
- **Browsers other than Chromium.** Firefox and Safari were not run in Playwright.
- **Screen-reader walkthroughs.** Automated axe checks only; no manual NVDA or VoiceOver session.
- **User testing (scope O6).** Not part of this engineering phase.

## How to reproduce

See "Checks" in the [README](../README.md). The end-to-end run re-seeds the demo data. The gate
part of the exit journey runs only between 07:00 and 19:59 campus time; outside that window it is
reported as skipped, not passed.
