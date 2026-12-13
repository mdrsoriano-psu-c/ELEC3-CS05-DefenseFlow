# DefenseFlow — Link-based email verification

Register a Student or Instructor account with a real accessible email. The server sends an expiring verification link through Brevo. Open the link, click Verify email, then return to sign in after the designated coordinator approves the identity. No OTP or numeric code is entered. Email ownership does not establish school enrollment or employment.

## Configuration

Keep the synthetic demo service on DEMO_MODE=true and AUTO_SEED=true. It does not send real email and cannot register real addresses. For a separate real-account service set DEMO_MODE=false, AUTO_SEED=false, NODE_ENV=production, APP_ORIGIN to the exact public HTTPS origin (no path), BREVO_API_KEY to a private, rotated key with transactional email sending permission, MAIL_FROM_EMAIL to a verified sender, and VERIFIER_EMAIL / VERIFIER_PASSWORD / VERIFIER_NAME to the dedicated verifier. Authorize the real service outbound IP ranges in Brevo as supported. Do not publish credentials. Back up records before changes. Render Free SQLite is ephemeral; do not use it for durable real student records.

## Flow and security

- Registration creates a pending account and requests a verification email. Provider failures leave it pending and show a resend option.
- The token is generated from 32 cryptographically random bytes. Only a SHA-256 digest with a link prefix is stored in the existing email_challenges table. The link expires after 30 minutes. Resend requires email/password and has a 60-second cooldown; it invalidates the previous link. Existing OTP challenges are not accepted; request a replacement link.
- The link goes to /verify-email#token=...; the fragment is removed from browser history after reading it. The landing page uses explicit confirmation via POST /api/auth/verify-email so a normal email link preview does not consume the token. Successful verification consumes the token atomically and does not create a login session or change role/approval state.
- POST /api/auth/resend-link resends with account credentials. Rate limits apply. Coordinator approval and normal password login still apply. Existing approved accounts and demo accounts are unchanged.
- A provider HTTP acceptance is not proof of inbox delivery. Check Brevo delivery logs and the test inbox; API authorization and IP restrictions must still be resolved.

## Testing

Run npm test. Tests cover mocked email, invalid/expired/replaced/reused links, provider failure, HTTPS origin validation and account approval/access gating. Actual Brevo delivery, browser behavior and deployment must be tested separately.
