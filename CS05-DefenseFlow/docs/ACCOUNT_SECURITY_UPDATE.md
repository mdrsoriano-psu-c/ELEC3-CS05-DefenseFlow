# DefenseFlow v1.2 — Profile and account verification (historical)

**Superseded registration and email configuration:** see [v1.3 email verification](EMAIL_VERIFICATION.md). The institutional-domain restriction and manual-only verification below describe the older v1.2 release, not the current system.

This update retains the three-room scheduler, CSV import, light/dark UI and existing database. SQLite adds account columns and an account review audit table on startup. Existing non-demo users are marked pending on first migration; seeded demo users remain approved. Existing records are not deleted. Old real users lacking a school ID or department must be manually checked against official records; the verifier can approve them after confirming their identity. Their next profile edit can fill in the department. Contact the administrator for protected ID/email corrections (no self-service identity recovery).

## Two isolated operating modes

- **Demo:** `DEMO_MODE=true`, synthetic `@example.test` accounts only; the 60 seeded users are accessible. `coordinator01@example.test` is the sole demo verifier. All seeded accounts have the documented public demo password; never use real personal information in this mode. No real accounts or records are exposed through the demo API.
- **Institutional:** `DEMO_MODE=false`, `INSTITUTION_DOMAIN=psu.edu.ph` (change only if officially appropriate). Real registration requires a name, institutional email, student/employee ID, program/department, role and 12+ character password. Seeded demo accounts cannot sign in; demo records are excluded from real scheduling. Real account verification is performed manually, not by email OTP or school SSO. A domain match alone is not proof of email ownership. Verify using official enrollment/employment records and an independent official communication channel before approving.

## Render environment settings (set before deploying this update)

Keep existing PORT (platform-provided), DATABASE_PATH, AUTO_SEED, APP_ORIGIN and NODE_ENV. Set NODE_ENV=production. For real mode set DEMO_MODE=false, INSTITUTION_DOMAIN=psu.edu.ph, VERIFIER_EMAIL to a dedicated unused official email, VERIFIER_NAME to the authorized coordinator's name, and VERIFIER_PASSWORD to a strong unique password of at least 12 characters. Do not include these values in GitHub, screenshots, or chat. On the first startup the verifier is created; subsequent startups do not reset its password. Only one real verifier can exist. If the configured email already belongs to an account, startup stops rather than silently granting privileges. Use an unused email. If the user is locked out, the school administrator must recover access through controlled database maintenance; there is no public password reset or MFA yet.

Render Free ephemeral SQLite storage can lose real accounts, audit logs, profiles, or schedules after restart or redeploy. Use a durable disk on a supporting plan or migrate to a managed database **before accepting actual institutional data**. Do not use real records on an ephemeral public demo. Keep a separate demo service/database for the course panel and 20-per-role proof. Existing demo data is seeded when the DB is empty; audit table begins empty and contains only actual reviews, not fabricated decisions.

## Test workflow

1. Run `npm test` from the project root. The existing API test now approves the newly registered student before login. The new account tests check migration, real/demo isolation, registration role validation, pending/rejected login denial, review authorization, audit log, profile field protection, password change and session invalidation.
2. In demo mode register a fictional `student` or `Instructor / Panelist` account at an `@example.test` email with a fake ID. Login must fail until approved.
3. Sign in as `coordinator01@example.test` using the existing demo password. Open Account verification, search the registration, approve it (or reject with a reason). A different demo coordinator cannot verify.
4. Sign in as the approved student/instructor. Open My profile. Add a photo or remove it; edit name and department. Email, ID, and role are read-only. Change password using the current password; sign in again.
5. In real mode, verify that a demo login fails, a real signup is pending, only the dedicated verifier can approve, and edits to real name/department require reapproval. Existing reservations remain recorded during reapproval.
6. Capture local desktop/mobile screenshots and verify the live deployment before marking the upgrade complete. No claim of live production testing is made by this ZIP.

## Security boundaries

Server-side role/status checks, one designated verifier per mode, salted scrypt passwords, HttpOnly/SameSite=Strict cookies (Secure in production), session invalidation after password/identity changes, login/registration rate limits (in-memory; per process), same-origin checks, parameterized SQL, bounded photo payloads and image type/signature checks. Photo processing resizes in browser, stores a small image data URL in SQLite, and never accepts SVG. Verification decisions record actor, status, time and reason. This is an educational baseline, not a production security certification: no MFA, email ownership confirmation, distributed rate limiter, antivirus image scanning or automated institutional roster integration. A school security/privacy review and durable storage are required before real adoption.
