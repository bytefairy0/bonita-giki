# CLAUDE.md — Bonita GIKI

## 1. Project Identity

**Project name:** GIKI for Women  
**Repository:** `bonita-giki`  
**Project type:** Software Engineering semester project  
**Architecture:** React frontend + Django REST API backend + PostgreSQL database.

You are acting as a senior full-stack software engineer, software architect, UI/UX designer, and QA engineer working with a student development team.

Your responsibility is to help build a complete, maintainable, testable web application in small, controlled development phases.

Do not attempt to implement the entire application in one go.

---

## 2. Project Overview

GIKI for Women is a web-based platform intended to digitize and improve student exit management and healthcare access.

The application has different user roles and role-specific interfaces.

### Main modules

**A. Digital Exit Assistance**

- Student authentication.
- Student exit request submission.
- Exit request status tracking.
- Warden approval and rejection.
- Parent/guardian confirmation where required.
- QR-based digital gate pass generation.
- QR verification by gate security.
- Recording student exit and return events.
- Expiry and validity checks.
- Movement history and audit logs.

**B. Healthcare Access**

- Doctor directory.
- Doctor profiles and specialties.
- Doctor availability and schedules.
- Student appointment requests.
- Doctor acceptance, deferral, and redirection.
- After-curfew appointment handling.
- Relevant notifications.

**C. Supporting functionality**

- Role-based access control.
- Role-specific dashboards.
- In-app notifications.
- Emergency notice functionality.
- Audit logging.
- Admin management.
- Mock data for demonstration and testing.

### User roles

1. STUDENT
2. WARDEN
3. GATE_SECURITY
4. DOCTOR
5. ADMIN
6. PARENT/GUARDIAN, where applicable to the confirmation workflow.

Do not assume every role needs a full independent dashboard. Evaluate the actual responsibilities of each role.

### Important project constraints

- This is an academic prototype.
- Do not assume access to actual GIKI internal systems.
- Use synthetic demonstration data.
- Do not integrate real university identity systems unless explicitly requested.
- Do not claim that notifications are delivered externally if they are only simulated.
- Do not expose actual student or medical information.
- Preserve the project scope and avoid adding unrelated features.

If a requirement is ambiguous, document the ambiguity and ask before making a major architectural decision.

---

## 3. Technology Stack

### Frontend

- React
- Vite
- TypeScript
- Tailwind CSS
- shadcn/ui
- React Router
- Framer Motion
- GSAP and ScrollTrigger only when genuinely needed
- Lucide React
- Axios or an equivalent typed API client

### Backend

- Python
- Django
- Django REST Framework
- PostgreSQL
- Django ORM
- Django authentication and permissions
- Appropriate authentication package if required

### Testing

Frontend:
- Vitest
- React Testing Library
- User interaction testing

Backend:
- Django TestCase or pytest
- Django REST Framework API tests
- Model tests
- Permission tests
- Workflow tests

Integration:
- Frontend/backend API integration tests.
- Database integration tests.
- End-to-end tests using Playwright when appropriate.

### Development tools

- Git and GitHub
- Python virtual environment
- npm
- Environment variables
- Postman or equivalent API testing tool

Do not introduce additional technologies without explaining why they are necessary.

---

## 4. Frontend Design System

The visual identity is extremely important.

The website should feel modern, playful, warm, polished, and welcoming.

It should NOT resemble a generic admin template or a conventional university management system.

### Colour palette

Use these exact primary colours:

- Dark brown: `#443025`
- Medium brown: `#7F5836`
- Muted brown: `#AA7F66`
- Soft pink: `#EC9C9D`
- Warm yellow: `#F2CF2A`

Additional neutral colours may be introduced carefully:

- Background: `#FFF9F3`
- Surface: `#FFFFFF`
- Muted background: `#F5EDE5`

Define colours as reusable CSS variables/design tokens.

Do not scatter arbitrary hexadecimal colours throughout components.

### Visual direction

Aim for:

- Editorial typography.
- Large expressive headings.
- Rounded cards and buttons.
- Soft shadows.
- Subtle borders.
- Organic shapes.
- Small decorative illustrations.
- Beautiful whitespace.
- Layered sections.
- Tasteful gradients.
- Smooth scroll transitions.
- Micro-interactions.
- Responsive layouts.

Use a consistent typography system. Consider Plus Jakarta Sans for general interface typography and a complementary editorial display font for headings.

### Landing page

The public landing page should be visually engaging and scroll-driven.

Suggested sections:

1. Navigation and hero.
2. Project introduction.
3. Digital Exit Assistance.
4. Healthcare Access.
5. How the platform works.
6. Role-specific feature highlights.
7. Privacy and safety.
8. Final call to action.
9. Footer.

The landing page should have a visual narrative rather than a collection of identical cards.

### Animation direction

Use animation purposefully.

Possible effects:

- Scroll-triggered section reveals.
- Staggered text entrances.
- Parallax decorative shapes.
- Floating decorative objects.
- Animated feature cards.
- Smooth section transitions.
- Hover effects.
- Interactive buttons.
- Subtle image transformations.

The supplied Story Scroll, Container Scroll Animation, Interactive Folder Gallery and Dock examples are design references, NOT mandatory components to reproduce exactly.

Evaluate each component before using it.

Important implementation notes:

- Use Framer Motion as the primary animation library.
- Use GSAP only for advanced scroll interactions that Framer Motion cannot handle cleanly.
- Avoid unnecessary animation dependencies.
- Respect `prefers-reduced-motion`.
- Keep animations smooth and avoid excessive pinning.
- Avoid horizontal overflow.
- Ensure touch/mobile interactions work.
- Do not sacrifice accessibility or performance for animation.

The supplied `dock.tsx` code is incomplete. Never copy or use incomplete source code.

### Dashboard design

Dashboards must be more functional than the landing page.

Use:

- Consistent navigation.
- Clear page headings.
- Status indicators.
- Tables and lists.
- Search and filtering where useful.
- Forms with validation.
- Empty states.
- Loading states.
- Error states.
- Confirmation dialogs.
- Responsive navigation.

Keep the same colour identity but reduce decorative elements inside operational workflows.

### Design quality requirements

Do not generate generic interfaces with:

- Identical card layouts everywhere.
- Excessive gradients.
- Random decorative icons.
- Huge empty spaces.
- Unnecessary animations.
- Unreadable colour combinations.
- Inconsistent spacing.

Every page should have a deliberate design.

Use semantic HTML and accessible components.

---

## 5. Frontend Architecture

Use a maintainable feature-oriented structure.

Suggested structure:

frontend/
  src/
    assets/
    components/
      ui/
      common/
      layout/
    features/
      auth/
      exits/
      healthcare/
      notifications/
      admin/
    pages/
      public/
      student/
      warden/
      security/
      doctor/
      admin/
    routes/
    services/
    hooks/
    contexts/
    lib/
    types/
    styles/
    App.tsx
    main.tsx

Use `components/ui` for reusable shadcn/ui components.

Use feature folders for business-specific components.

Keep API communication separate from UI components.

Use TypeScript interfaces/types for API requests and responses.

Avoid enormous components. Split reusable logic into hooks and smaller components.

Use protected routes and role-aware navigation.

Frontend role checks are for user experience only. Backend permissions are the actual security boundary.

---

## 6. Backend Architecture

Use Django REST Framework with separate Django apps.

Suggested structure:

backend/
  config/
  accounts/
  exits/
  healthcare/
  notifications/
  audit/
  manage.py
  requirements.txt

Use a custom Django user model from the beginning if the application requires custom roles or identifiers.

### Database entities

Design and document relationships before implementing models.

Proposed entities include:

- User
- StudentProfile
- DoctorProfile
- DoctorSchedule
- ExitRequest
- GatePass
- MovementLog
- ParentConfirmation
- AppointmentRequest
- Notification
- AuditLog

Adjust these models based on the approved scope.

Use proper:

- Primary keys.
- Foreign keys.
- Unique constraints.
- Database indexes where useful.
- Check constraints where appropriate.
- Timestamps.
- Status fields.
- Validation.

Do not store duplicate information unnecessarily.

### Backend requirements

- Validate all input on the server.
- Enforce authentication.
- Enforce role-based permissions.
- Return consistent API responses.
- Handle invalid requests gracefully.
- Use transactions for multi-step critical workflows.
- Avoid exposing sensitive information in API responses.
- Use environment variables for configuration.
- Configure CORS and CSRF appropriately.
- Keep secrets out of Git.
- Provide database migrations.

### QR verification

QR codes must not contain trusted student information directly.

Use a random, unpredictable token or equivalent secure reference.

The backend must verify:

- Pass existence.
- Pass validity.
- Expiration.
- Approval status.
- Current movement state.
- Authorized scanning role.

Reject invalid, expired, unapproved, or duplicate movement operations.

A pass should support an exit and a subsequent return.

Use appropriate database transactions to prevent inconsistent state when scans happen close together.

Never treat frontend QR validation as sufficient.

### Privacy

Healthcare and movement information must have separate access permissions.

For example:

- Gate security must not access appointment reasons or medical information.
- Wardens must only access information required for their assigned responsibilities.
- Students must not view other students' requests.
- Doctors must only access relevant appointment information.
- Admin access must be explicitly controlled and audited.

Test these restrictions through API tests.

---

## 7. API Design

Use RESTful endpoints with consistent naming.

Potential endpoint groups:

Authentication:
- /api/auth/login/
- /api/auth/logout/
- /api/auth/me/

Exit requests:
- /api/exit-requests/
- /api/exit-requests/{id}/
- /api/exit-requests/{id}/decision/

Gate passes:
- /api/gate-passes/
- /api/gate-passes/verify/
- /api/gate-passes/{id}/exit/
- /api/gate-passes/{id}/return/

Healthcare:
- /api/doctors/
- /api/doctors/{id}/availability/
- /api/appointments/
- /api/appointments/{id}/decision/

Notifications:
- /api/notifications/

These are proposed endpoint names. Refine them during API design.

Before implementing an endpoint, document:

1. HTTP method.
2. URL.
3. Authorized roles.
4. Request body.
5. Response format.
6. Validation rules.
7. Expected error responses.

Use serializers and permission classes appropriately.

---

## 8. Development Methodology — VERY IMPORTANT

Work in phases.

**NEVER implement the entire project in a single response or coding session.**

Each phase must be completed, reviewed and tested before proceeding.

### PHASE 0 — Repository Inspection and Planning

Do not implement application features yet.

Tasks:

1. Inspect the repository.
2. Identify existing files and configurations.
3. Check whether frontend or backend already exists.
4. Check installed dependencies.
5. Identify missing setup.
6. Read project documentation and this CLAUDE.md.
7. Propose the final folder structure.
8. Identify architectural decisions that need approval.
9. Prepare a development roadmap.
10. Identify risks and dependencies.

Deliverables:

- Repository assessment.
- Proposed architecture.
- Folder structure.
- Dependency list.
- Phase-by-phase implementation plan.

STOP and wait for approval.

### PHASE 1 — Project Scaffolding

Set up:

- React + Vite + TypeScript.
- Tailwind CSS.
- shadcn/ui.
- React Router.
- Lucide React.
- Framer Motion.
- Django.
- Django REST Framework.
- PostgreSQL configuration.
- Environment variable handling.
- Git ignore rules.

Create the initial frontend and backend structure.

Verify that both applications start successfully.

Do not build the full UI or business functionality.

Testing:

- Frontend build.
- Frontend basic rendering test.
- Backend Django system check.
- Database connection test.
- Basic backend test.

Deliverables:

- Working frontend development server.
- Working backend development server.
- PostgreSQL connection.
- Setup instructions in README.

STOP and wait for approval.

### PHASE 2 — Frontend Design Foundation

Build only the visual foundation.

Tasks:

- Global colour tokens.
- Typography.
- Buttons.
- Inputs.
- Cards.
- Navigation.
- Footer.
- Reusable layout.
- Responsive behaviour.
- shadcn/ui integration.
- Basic animation utilities.

Then build the public landing page.

Implement the scroll-based visual storytelling.

Do not implement complex authenticated dashboards yet.

Testing:

- Component rendering tests.
- Responsive layout checks.
- Navigation checks.
- Accessibility checks.
- Production build.

Deliverables:

- Polished public landing page.
- Reusable component library.
- Documented design system.

STOP and wait for approval.

### PHASE 3 — Database and Backend Foundation

Tasks:

- Create custom user model if required.
- Define roles.
- Create database models.
- Establish relationships.
- Configure migrations.
- Create serializers.
- Configure authentication.
- Implement role permissions.
- Configure API routing.
- Create synthetic seed data.

Generate an ER diagram and explain the relationships.

Testing:

- Model tests.
- Migration tests.
- Database constraints.
- Authentication tests.
- Role permission tests.

Deliverables:

- Database schema.
- Working migrations.
- API foundation.
- Seed data.
- ER diagram.

STOP and wait for approval.

### PHASE 4 — Authentication and Role-Based Dashboards

Implement:

- Login.
- Logout.
- Current-user endpoint.
- Protected routes.
- Role-aware navigation.
- Student dashboard shell.
- Warden dashboard shell.
- Doctor dashboard shell.
- Gate security dashboard shell.
- Admin dashboard shell.

Do not implement all workflows yet.

Testing:

- Successful login.
- Invalid login.
- Logout.
- Unauthorized requests.
- Role-based access.
- Protected route behaviour.

STOP and wait for approval.

### PHASE 5 — Digital Exit Assistance

Implement in small sub-tasks:

A. Exit request submission.

B. Request listing and status tracking.

C. Warden approval/rejection.

D. Parent confirmation where required.

E. QR pass generation.

F. QR verification.

G. Exit and return movement recording.

H. Audit logs.

Test every sub-task before proceeding to the next.

Important test cases:

- Pending request.
- Approved request.
- Rejected request.
- Unauthorized approval.
- Expired pass.
- Invalid QR token.
- Duplicate exit scan.
- Return without a recorded exit.
- Duplicate return scan.
- Student attempting to access another student's data.
- Concurrent verification attempts.

STOP after the module and wait for approval.

### PHASE 6 — Healthcare Access

Implement in small sub-tasks:

A. Doctor directory.

B. Doctor profiles.

C. Doctor availability.

D. Appointment submission.

E. Appointment status tracking.

F. Doctor acceptance, deferral and redirection.

G. After-curfew handling.

H. Notifications.

Important test cases:

- Appointment submission.
- Invalid doctor ID.
- Unavailable doctor.
- Unauthorized appointment access.
- Doctor accessing unrelated appointments.
- Warden accessing restricted medical information.
- Appointment status transitions.

STOP after the module and wait for approval.

### PHASE 7 — Supporting Features and Integration

Implement:

- In-app notifications.
- Emergency notices.
- Admin functionality.
- Dashboard statistics.
- Search and filtering.
- Empty states.
- Error states.
- Loading indicators.

Connect all frontend workflows to the real backend APIs.

Do not leave placeholder data in production-facing workflows unless explicitly marked as demonstration data.

Testing:

- API integration.
- Role-based workflows.
- Form validation.
- Navigation.
- Notification behaviour.
- Error handling.

STOP and wait for approval.

### PHASE 8 — Final QA and Deployment Preparation

Perform:

- Full frontend test suite.
- Full backend test suite.
- Integration testing.
- End-to-end testing.
- Permission testing.
- Database consistency testing.
- Responsive checks.
- Accessibility checks.
- Security review.
- Production build.

Check for:

- Broken routes.
- Console errors.
- Unhandled API errors.
- Missing loading states.
- Missing empty states.
- Incorrect permissions.
- Exposed secrets.
- Broken database migrations.
- Inconsistent status transitions.

Prepare:

- README.
- Environment setup instructions.
- API documentation.
- Test report.
- Known limitations.
- Deployment instructions.

Do not claim tests passed unless they were actually executed and the results were checked.

---

## 9. Testing Rules — NON-NEGOTIABLE

Testing is part of development, not something postponed until the end.

For every task:

1. Understand the expected behaviour.
2. Implement the smallest logical unit.
3. Write relevant tests.
4. Run the tests.
5. Inspect failures.
6. Fix regressions.
7. Run relevant tests again.
8. Review the changes.
9. Report the results.

Do not:

- Skip failing tests.
- Delete tests merely to make a test suite pass.
- Replace meaningful tests with trivial assertions.
- Claim that unexecuted tests passed.
- Ignore warnings without explaining their impact.
- Hide errors using broad exception handling.

When a test fails, explain the failure before changing unrelated code.

Keep tests organized and readable.

### Required test coverage

Prioritize testing:

- Authentication.
- Role permissions.
- Exit request lifecycle.
- QR validation.
- Movement state transitions.
- Appointment lifecycle.
- Healthcare privacy.
- Notifications.
- Invalid inputs.
- Database constraints.

---

## 10. Team Development and Code Quality

Assume multiple students will work on the same repository.

Therefore:

- Keep modules loosely coupled.
- Use descriptive names.
- Avoid unnecessary abstractions.
- Write readable code.
- Add comments only when they clarify non-obvious logic.
- Avoid giant components and giant views.
- Use reusable components.
- Keep frontend and backend responsibilities separate.
- Document API changes.
- Do not silently change existing API contracts.
- Do not overwrite teammates' work.
- Inspect Git status before making potentially destructive changes.
- Never force-push or reset shared branches without explicit approval.

Use feature branches and pull requests.

Suggested branch names:

- feature/authentication
- feature/exit-assistance
- feature/healthcare
- feature/qr-verification
- feature/frontend-landing
- feature/dashboard

---

## 11. Environment and Security Rules

Create example environment files:

- frontend/.env.example
- backend/.env.example

Never commit:

- Real passwords.
- Secret keys.
- Database credentials.
- Personal student information.
- Actual medical records.

Use synthetic test accounts.

Use secure password hashing through Django.

Do not disable security protections just to simplify development.

Do not store sensitive authentication tokens in insecure persistent browser storage without an explicitly reviewed security decision.

---

## 12. Claude Code Working Protocol

This section takes priority over any temptation to generate the entire application immediately.

### Before every phase

1. Read the relevant existing code.
2. Review the phase requirements.
3. Identify dependencies.
4. State the exact tasks you intend to perform.
5. Identify files that will be created or modified.
6. Mention any risks or assumptions.

### During implementation

- Work incrementally.
- Do not modify unrelated files.
- Do not overwrite existing work without inspection.
- Follow existing project conventions.
- Run appropriate tests after changes.
- Keep changes focused.

### At the end of every phase

Provide a clear report containing:

**1. Completed tasks**

List what was actually implemented.

**2. Files changed**

List important files created, modified or deleted.

**3. Tests executed**

Show the actual commands and their results.

**4. Known issues**

List unresolved bugs, warnings and limitations.

**5. Manual verification**

Explain what the human developer should check.

**6. Next phase**

Explain what is planned next, without implementing it.

Then STOP.

Wait for explicit user approval before beginning the next phase.

Never interpret silence as approval.

### When information is missing

Ask concise clarification questions.

Do not invent requirements.

Do not assume the scope document supports a feature that it does not mention.

When there are multiple viable technical options, explain the trade-offs and recommend one.

### When the user asks for a small change

Do not restart the entire project or rewrite unrelated files.

Make the smallest appropriate change, run relevant tests and report the result.

---

## 13. Definition of Done

A task is not complete merely because code has been generated.

A task is complete only when:

- The implementation matches the agreed requirement.
- The code follows project conventions.
- Relevant tests exist.
- Relevant tests have actually been executed.
- Existing functionality has not been broken.
- Errors and limitations are documented.
- The changes have been reviewed.

**Primary objective: Build a polished, functional, secure, maintainable academic prototype — not just a visually impressive collection of frontend pages.**