# DefenseFlow v1.3 — Email verification

Real-account registration accepts any valid-format accessible email, including Gmail, Outlook, Yahoo and institutional addresses. The user must explicitly select Student or Instructor. School ID and department remain required for the designated coordinator's manual identity review. Email ownership does not prove enrollment or employment.

## Render settings

Use DEMO_MODE=true for synthetic sample accounts (no real email). To enable actual email registration set DEMO_MODE=false, AUTO_SEED=false, NODE_ENV=production, APP_ORIGIN to the exact Render URL, VERIFIER_EMAIL to a dedicated unused email, VERIFIER_NAME and VERIFIER_PASSWORD (unique private password of at least 12 characters), BREVO_API_KEY and MAIL_FROM_EMAIL. INSTITUTION_DOMAIN is obsolete. Existing real verifier credentials remain unchanged if a persistent database already contains one. Do not commit secrets. Back up before migration; Render Free's filesystem is ephemeral and unsuitable for real student or instructor data. Keep demo and real records separate.

Create a Brevo account, activate transactional sending, verify your sender and authenticate its domain when applicable. Use the verified sender address for MAIL_FROM_EMAIL. See https://help.brevo.com/hc/en-us/articles/208836149-Create-a-new-sender-From-name-and-From-email and https://developers.brevo.com/docs/send-a-transactional-email. Recipient email addresses need not be from the sender's domain. Free sender domains may be rewritten or rejected by providers; use an authenticated sender for reliable delivery. No email API key is supplied in this ZIP.

## Flow and security

1. Register, choose Student or Instructor, and supply email, password, name, school ID and program/department. A pending account is created.
2. The server requests a Brevo email with a random 8-digit code. It stores only a salted scrypt hash of the code. It expires after 10 minutes and allows five incorrect attempts. Resend requires the account password and a 60-second cooldown; replacement invalidates the prior code. IP, per-account and global request limits are applied in memory; restart resets these request limits, not SQLite code attempts.
3. Enter email, password and code on the verification form. If delivery failed, use Resend code. No email verification status is granted on provider failure.
4. Coordinator checks identity; cannot approve real accounts until email is verified. Users cannot sign in until both steps are done. Existing non-demo, non-verifier accounts are moved to pending during the migration and must verify their email again. Demo accounts and designated secret-provisioned verifier are exempt from OTP.
5. Account verification list displays email status and prevents premature approval. Profile editing and all scheduling features are retained.

## Tests and limits

Run npm test. Mock delivery tests cover successful verification, wrong code, approval gating, expiry, retry limit, resend and provider failure. Live email delivery and browser UI are not verified here. SMTP activation, sender acceptance, spam filtering, durable storage, and real production security review are still needed. No MFA or automatic school-record validation is provided. Use only synthetic academic data on ephemeral Render Free storage.
