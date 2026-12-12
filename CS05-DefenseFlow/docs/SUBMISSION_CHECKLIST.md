# CS-05 submission checklist (honest current status)

Based on the instructor's ELEC3 Node.js Case Study Project: Requirements and Guides, SY 2026–2027, sections 1–15. The supplied CS-05 listing specifies the title, suggested holiday/email/calendar integration, and no required payments; no separate detailed CS-05 specification was supplied. One panel member per defense, three user roles, and scheduling hours are implementation assumptions.

## Verified in restricted local review
- [x] Separate Node.js ES modules project; no Python in the delivered system.
- [x] SQLite schema and repeatable seed: 20 students, 20 panelists, 20 coordinators; 20 groups, 20 defenses, 20 availability records.
- [x] Local API registration/login, group CRUD, scheduling, conflict checks, approval, role permissions and calendar export tested with mocked holiday data.
- [x] 20 passing native Node test runner tests; before/after shared validation contract (baseline 2 pass / 4 fail, final 6 pass).
- [x] Responsive desktop and phone screenshot renders, architecture and Compare pages, README 16-section structure and REST endpoint table.
- [x] Holiday v4 integration code, caching, timeout and failure handling; successful and failed mock tests.
- [x] Railway config, .env.example, .gitignore and npm scripts.

## Remaining before presentation — not yet verified
- [ ] On laptop with internet, install Express/Helmet (`npm install`), generate package-lock.json and commit it; copy .env.example to .env; run npm start and npm run dev separately.
- [ ] Run npm test with installed dependencies and verify Express path; extend unit tests so every business-logic function has positive/negative/boundary cases. Save the real terminal screenshot and `npm test > docs/test-results.txt`.
- [ ] Check Nager.Date live response by signing in and pressing Check holidays. Verify live scheduling on a nonholiday with published panel availability; check rejection for holiday and overlap. Current mock proof does not establish live connectivity.
- [ ] Test endpoints manually with Postman or VS Code REST Client; capture real status and JSON response screenshots.
- [ ] Capture desktop/mobile screenshots directly from the browser, verify keyboard navigation, contrast, theme and empty/loading/error states. Verify architecture and compare page URLs.
- [ ] Group members personally review and improve the AI baseline and final code; update AI disclosure and comparison table to accurately describe actual contributions. Create their own feature branches, commits and reviewed PRs. Confirm contributor counts and README contributor names/usernames; instructor access if private. No fake authors or backdated commits.
- [ ] Deploy to a free-tier platform, confirm plan/volume restrictions, configure environment, verify live URL and database counts; do not use real personal data. Add URL to README, GitHub About and the class signup sheet Remarks column.
- [ ] Make presentation slides including comparison table, evidence, architecture, team member names and responsibilities. Rehearse 10–15 minute demo and 5–10 minute Q&A.

## Suggested presentation workflow
1. Sign in as panel01@example.test; publish an available future weekday (not a holiday) 08:00–17:00. Demo password: DefenseDemo!26.
2. Sign out, register a new synthetic student account, then sign in and create a new group.
3. Select the panel and published date, enter 10:00–11:00 and a free room. Submit. Show invalid time / conflicting request rejection, edit pending record.
4. Sign out; sign in as coordinator01@example.test, find request, approve; sign in as student/panel to view approved defense and download ICS. Coordinator can delete a demonstration request, then delete unlinked group.
5. Show holiday integration, architecture, Compare, API response, tests and GitHub contributions.

No payment integration required for CS-05. Email notices and multiple-panel assignment not implemented; Nager.Date and local calendar export cover the selected integration scope. If instructor requires other case-specific features, update the system accordingly.
