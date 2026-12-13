# 1. DefenseFlow — CS-05 Capstone Defense Scheduling System

**Demo website:** [DefenseFlow](https://defenseflow-psu.onrender.com/) · [Project folder](CS05-DefenseFlow/) · [GitHub Actions](https://github.com/mdrsoriano-psu-c/ELEC3-CS05-DefenseFlow/actions)

> Documentation review: this root README is copied from the existing project README. Verify the latest account approval flow, API routes, environment settings, test results, deployment and individual contributions before submission. Demo emails are simulated; live Brevo delivery must be confirmed separately.

A Node.js scheduling workspace for capstone groups, panel members and coordinators. **Deployment:** Render service `defenseflow-psu` showed a successful v1.1 deployment on December 12, 2026 (user-provided screenshot). The v1.4 update was pushed to GitHub; 38/38 local tests and GitHub Actions run #1 passed. Configured service URL: https://defenseflow-psu.onrender.com (latest live workflows and deployment still require verification).

## 2. Problem, objectives and intended users
Manual scheduling can lead to overlapping rooms, panel unavailability, inconsistent dates and difficulty tracking approval. DefenseFlow centralizes requests, validates proposed time windows, prevents conflicts, and lets students and panel members view confirmed schedules. Intended users: students (group registration and requests), panel members (availability and assigned defenses), coordinators (review, scheduling and decisions). Design assumptions: one assigned panelist per defense, weekdays 08:00–17:00 PHT, minimum 30 minutes, three defense rooms (Room 1–3), automatic scheduling excludes 12:00–13:00 lunch, no fees. Confirm the institutional policy with the instructor before treating these assumptions as official.

## 3. Features

Premium UI update: role-aware sidebar, separate workspace views, real status metrics and upcoming approved defenses, mobile navigation, password visibility control, and persistent light/dark theme (including Architecture and Compare). [Update and verification](CS05-DefenseFlow/docs/UI_UPDATE.md).

![Dark dashboard](CS05-DefenseFlow/docs/screenshots/dashboard_dark.png)
- Student / Instructor dropdown; real email verification by one-time emailed link, then pending coordinator approval; one designated coordinator verifier; role-based login, hashed passwords and private authenticated records.
- My Profile: optional photo, name and department editing, protected email/ID/role, password change and session revocation. Real identity changes require reapproval.
- Separate synthetic demo and real-account modes; account review audit log. See [email verification setup](CS05-DefenseFlow/docs/EMAIL_VERIFICATION.md).
- Group create/read/update/delete; defense request create/read/update/delete with role restrictions.
- Panel CSV teaching schedule import (date,start,end), automatic free-window calculation, coordinator preview and batch generation of pending defense schedules, three fixed rooms.
- Panel availability; pending/approved/declined/completed workflow; overlapping group, panel and room checks.
- Philippine national public holiday lookup and blocking, with friendly errors; no booking if holiday verification is unavailable and there is no cached result.
- Private notification inbox and unread bell; confirmed schedules, changes and cancellations notify the group owner, coordinator-linked verified students and assigned instructor. Brevo email queue retries up to three attempts; delivery status is visible to coordinators.
- Installable PWA manifest, icons and service worker; offline fallback caches only public static files, not account data.
- Search and status filter, responsive light/dark interface, approved schedule `.ics` export, architecture and Compare pages.

![Coordinator desktop dashboard](CS05-DefenseFlow/docs/screenshots/after_desktop.png)

[Mobile dashboard](CS05-DefenseFlow/docs/screenshots/after_mobile.png) · [Architecture screenshot](CS05-DefenseFlow/docs/screenshots/architecture.png)

See [Scheduling update and CSV workflow](CS05-DefenseFlow/docs/SCHEDULING_UPDATE.md). Dashboard screenshots from the previous premium UI are retained as historical comparison evidence.

## 4. Tech stack
Node.js 22.13+ (tested on 22.16.0), JavaScript ES modules, Express 5, Helmet 8, Node built-ins (http, fs, path, crypto, sqlite, url), SQLite via `node:sqlite`, HTML/CSS/vanilla JS, Node `node:test` and `node:assert/strict`. Render is the selected host; v1.1 deployment was reported successful. v1.4 CI passed; latest Render deployment verification pending. Offline review adapter is a separate native HTTP adapter; it uses the same service and API handlers, not a replacement for Express on normal startup. SQLite operations are short synchronous calls in this small demo; file and external HTTP I/O use asynchronous calls. `node:sqlite` emits an experimental warning in Node 22.

## 5. System architecture
Open `/architecture` in the running application. Repository page: [docs/architecture.html](CS05-DefenseFlow/docs/architecture.html) (open through server for styles). Diagram:
```mermaid
flowchart TD
  A[Student / Panel / Coordinator] -->|HTTPS / HTML| B[Render - v1.4 live verification pending]
  B --> C[Responsive frontend]
  C -->|fetch JSON / session cookie| D[Express + Helmet / custom middleware]
  D --> E[Account verification, API routes and scheduling services]
  E -->|SQL transaction| F[(SQLite)]
  E -->|fetch / timeout / cache| G[Nager.Date v4]
  E --> H[Calendar ICS export]
```

## 6. Course topics map
| Syllabus topic | Actual file/function |
|---|---|
| Variables, constants, data types, operators, conditionals, loops, arrays, objects | `src/db/seed.js: seed`, `src/services/scheduling.js: saveDefense`, `src/services/planner.js: buildPlan` |
| Functions, parameters, return values, arrow functions and methods | `src/services/validation.js: validateWindow`, `public/app.js: renderDefenses` (`filter`, `some`, `map`) |
| Callbacks | `src/app.js: handler` (`fs.readFile` callback), `src/middleware/http.js: logger` (EventEmitter finish listener), `public/app.js: action` |
| Synchronous/asynchronous, blocking/nonblocking | `src/db/database.js: one/run` synchronous SQLite; `src/app.js: handler` async file read; `src/services/holidays.js: get` async network |
| Promises then/catch/finally, async/await | `src/services/holidays.js: get`, `src/services/scheduling.js: saveDefense` |
| throw, try/catch/finally, async errors | `src/services/scheduling.js: saveDefense` transaction rollback; `public/app.js: action`; `src/middleware/http.js: errorHandler` |
| Modules | `src/app.js` imports routes, utilities, and services; package type module. ESM `import/export` is used rather than CommonJS `require/module.exports`. |
| npm, dependencies, devDependencies, scripts | `package.json` Express, Helmet; no dev dependencies needed for built-in runner |
| Built-ins fs, path, events, crypto, url | `src/app.js: handler`, `src/utils/auth.js: hashPassword/newToken`, `src/middleware/http.js: logger`, `src/db/database.js: openDatabase` |
| HTTP server, REST, JSON, methods | `src/server.js`, `src/routes/api.js: apiRouter` |
| Built-in/custom/third-party/error middleware | `src/app.js: createApp` (express.json, Helmet, logger), `src/middleware/http.js: requireRole/errorHandler` |
| Git/GitHub branches and collaboration | Pending real member commits and pull requests; see deployment checklist. |

## 7. RESTful API
JSON except 204 responses and calendar downloads. Error format: `{"error":"message"}`. Successful GET/PUT/PATCH 200; POST creation 201; DELETE 204; invalid data 400; login required 401; unauthorized 403; missing 404; conflict 409; upstream unavailable 503. Browser uses same-origin HTTP-only session cookie. Example JSON below uses synthetic IDs.

| Method | Path | Purpose | Request body | Sample response | Role |
|---|---|---|---|---|---|
| GET | /api/health | Health | — | `{"status":"ok"}` | Public |
| GET | /api/auth/config | Public mode and email service availability | — | `{"demo":true,"email_verification":false,"mail_configured":false}` | Public |
| POST | /api/auth/register | Student/instructor signup | `{"name":"Demo","email":"demo@example.test","password":"DemoPass1234","role":"student","school_id":"DEMO-001","department":"BSIT"}` | `{"id":61,"role":"student","status":"pending"}` | Public |
| POST | /api/auth/verify-email | Verify one-time email link | `{"token":"<64 hex characters>"}` | `{"email_verified":true,"status":"pending"}` | Public with one-time token |
| POST | /api/auth/resend-link | Send replacement link | `{"email":"...","password":"..."}` | `{"email_sent":true}` | Public with account credentials |
| POST | /api/auth/login | Login | `{"email":"student01@example.test","password":"DefenseDemo!26"}` | `{"id":1,"role":"student",...}` + cookie | Public |
| POST | /api/auth/logout | Logout | `{}` | 204 | Any |
| GET | /api/me | Current account | — | `{"id":1,"role":"student","status":"approved",...}` | Signed in |
| PUT | /api/me | Edit own profile | `{"name":"Demo","department":"BSIT","photo":""}` | Updated profile | Signed in |
| PUT | /api/me/password | Change password | `{"current_password":"OldPassword123","new_password":"NewPassword123"}` | 204; sessions revoked | Signed in |
| GET | /api/account-verifications | List registrations | — | `[{"id":61,"status":"pending",...}]` | Designated verifier |
| PATCH | /api/account-verifications/:id | Approve or reject account | `{"status":"approved"}` or rejection with reason | `{"id":61,"status":"approved"}` | Designated verifier |
| GET | /api/panels | Panel list | — | `[{"id":21,"name":"Panel Demo 01"}]` | Signed in |
| GET | /api/groups | Group list | — | `[{"id":1,"title":"Sample Capstone 01",...}]` | Student own / coordinator all; panel empty |
| POST | /api/groups | New group | `{"title":"Demo capstone","members":"A, B"}` | `{"id":21,"title":"Demo capstone",...}` | Student |
| GET | /api/groups/:id | Group details | — | `{"id":1,"title":"Sample Capstone 01",...}` | Owner/coordinator |
| PUT | /api/groups/:id | Edit group | `{"title":"Edited title","members":"A, B"}` | `{"id":1,"title":"Edited title",...}` | Owner/coordinator |
| DELETE | /api/groups/:id | Delete unlinked group | — | 204 | Owner/coordinator |
| GET | /api/availability | Panel hours | — | `[{"id":1,"panel_id":21,"day":"2030-01-07","start":"08:00","end":"17:00",...}]` | Signed in |
| POST | /api/availability | Publish hours | `{"day":"2030-01-07","start":"08:00","end":"17:00"}` | `{"id":21,"panel_id":21,...}` | Panel |
| DELETE | /api/availability/:id | Remove unlinked hours | — | 204 | Panel owner |
| GET | /api/teaching-schedule | Own teaching records | — | `[{"day":"2030-01-07","busy":[]}]` | Panel |
| POST | /api/teaching-schedule/import | Import teaching hours, recompute free windows | `{"csv":"date,start,end\n2030-01-07,09:00,11:00"}` | `{"days":1,"windows":2,...}` | Panel |
| POST | /api/defenses/plan | Preview schedules | `{"from":"2030-01-07","to":"2030-01-08","duration":60}` | `{"proposed":[],"unscheduled":[],"preview":"..."}` | Coordinator |
| POST | /api/defenses/generate | Save verified preview | Same fields plus `preview` from plan | `{"proposed":[],"unscheduled":[]}` | Coordinator |
| GET | /api/defenses | Request board | — | `[{"id":1,"status":"approved",...}]` | Student own or linked approved/completed / panel assigned / coordinator all |
| POST | /api/defenses | Submit request | `{"group_id":1,"panel_id":21,"day":"2030-01-07","start":"09:00","end":"10:00","room":"Room 1","notes":"Demo"}` | `{"id":21,"status":"pending",...}` | Student/coordinator |
| GET | /api/defenses/:id | Request details | — | `{"id":1,"status":"approved",...}` | Owner/linked student (approved/completed)/assigned panel/coordinator |
| PUT | /api/defenses/:id | Reschedule | Same fields as POST | `{"id":21,"status":"pending",...}` | Owner pending/coordinator |
| PATCH | /api/defenses/:id/status | Review request | `{"status":"approved"}` | `{"id":21,"status":"approved",...}` | Coordinator |
| DELETE | /api/defenses/:id | Delete request | — | 204 | Owner pending/coordinator |
| GET | /api/defenses/:id/calendar | Calendar export | — | text/calendar | Owner/linked student/assigned panel/coordinator; approved/completed |
| GET | /api/holidays?year=2026 | National public holidays | — | `[{"date":"2026-01-01","name":"New Year's Day"}]` | Signed in |
| GET | /api/notifications | Own notification inbox | — | `{unread,items}` | Authenticated |
| PATCH | /api/notifications/:id/read | Read own notice | `{}` | 204 | Recipient |
| PATCH | /api/notifications/read-all | Read all own notices | `{}` | 204 | Authenticated |
| GET | /api/notification-delivery | Recent email delivery activity | — | `[{email_state,attempts,...}]` | Coordinator |
| GET | /api/groups/:id/students | List linked students | — | `[{id,name,email}]` | Coordinator |
| POST | /api/groups/:id/students | Link approved student | `{email}` | `[{id,name,email}]` (201) | Coordinator |
| DELETE | /api/groups/:id/students/:studentId | Unlink student | — | 204 | Coordinator |

Use `docs/api.http` with a REST client or Postman (manual proof pending). Automated fetch-based endpoint tests are in `test/api.test.js`. Notification endpoint tests are in `test/notifications.test.js`.

## 8. External API and payment
[Nager.Date Community v4](https://nagerholidays.com/api) · no key · `GET https://nagerholidays.com/api/v4/Holidays/PH/{year}`. Purpose: display Philippine national public holidays and reject national public holidays in scheduling. Five-second timeout, 24-hour per-year cache, concurrent request deduplication, stale-cache fallback and friendly 503 when no verified data is available. v3 is being retired 31 January 2027, so v4 is used. Live outbound API request could not be confirmed in the restricted review environment; tests mock success and failure. Test live before presentation. 

[Brevo transactional email API](https://developers.brevo.com/reference/send-transac-email) · private key · POST `https://api.brevo.com/v3/smtp/email`. Delivers email verification links and confirmed schedule notices in real-account mode; mocked delivery tests only. See [email verification setup](CS05-DefenseFlow/docs/EMAIL_VERIFICATION.md).

No payment: case study does not collect fees. Calendar files are generated by the npm `ics` package (`src/services/scheduling.js: calendarFile`), not an external API. Philippine schedule times are converted to UTC for calendar import. Demo-mode schedule notices are simulated; no real email is sent.

## 9. Installation and run
Install Node.js 22 LTS or newer (22.13+). Extract ZIP, open `CS05-DefenseFlow` in VS Code, then PowerShell:
```powershell
Copy-Item .env.example .env
npm install
npm run seed
npm test
npm start
```
Open http://localhost:3000. To use watch mode, stop the server with Ctrl+C and run `npm run dev`. `npm start` calls `prestart` (`npm install`) automatically. If npm registry access is blocked only, explicit local review fallback: `$env:OFFLINE_REVIEW='true'; node --env-file=.env src/server.js`. This runs the native adapter, not Express, and is not the final deployment mode. Close it before starting Express. Remove the variable with `Remove-Item Env:OFFLINE_REVIEW`.

## 10. Environment variables
| Name | Default / example | Purpose |
|---|---|---|
| PORT | 3000 | HTTP listener |
| DATABASE_PATH | ./data/defenseflow.sqlite | Local SQLite file; set persistent mount path on hosting |
| APP_ORIGIN | blank locally | Optional exact HTTPS origin in deployment for CSRF protection |
| AUTO_SEED | true | Auto-create synthetic sample data only when database is empty |
| DEMO_MODE | true locally; false for real use | Isolate synthetic and institutional accounts |
| BREVO_API_KEY | blank | Private Brevo transactional email API key (real mode) |
| MAIL_FROM_EMAIL | blank | Verified Brevo sender address (real mode) |
| VERIFIER_EMAIL | blank | Dedicated real account email (real mode) |
| VERIFIER_PASSWORD | blank | First-start secret; never commit actual value |
| VERIFIER_NAME | Account Verifier | Display name |

`OFFLINE_REVIEW=true` is an optional process-only diagnostic flag, not a deployment variable. `.env` and local database files are gitignored. Demo account password is for synthetic accounts only; no real account or API secrets are provided. Do not use this demo database for real student information.

## 11. Database setup and sample data
`npm run seed` is repeatable. Server seeds an empty DB by default. Schema in `src/db/database.js`:
- users (id, name, unique email, password hash, role, status, school ID, department, photo, email verification timestamp, verifier and review metadata)
- email_challenges (user ID, SHA-256 link-token digest, expiry, sent time, legacy attempts field)
- groups (id, title, members, owner_id → users)
- defenses (id, group_id → groups, panel_id → users, day, start, end, room, status, notes)
- availability (id, panel_id → users, day, start, end)
- group_students (group_id → groups, user_id → users; verified student membership)
- notifications (recipient user, defense ID snapshot, event, message, read timestamp, queued email state and retry metadata)
- teaching_imports (panel_id → users, day, busy_json; unique panel/date)

| Sample users | Count | Example login |
|---|---:|---|
| Student | 20 | student01@example.test |
| Panel | 20 | panel01@example.test |
| Coordinator | 20 | coordinator01@example.test |
| Total | 60 | Demo password for all: `DefenseDemo!26` |

| Main table | Initial records |
|---|---:|
| users | 60 |
| groups | 20 |
| defenses | 20 |
| availability | 20 |
| teaching_imports | 20 |
| group_students | 20 synthetic links |
| notifications | 42 synthetic notices on fresh demo seed |

Seed records use fictional identities, no real personal data. Demo logins work only in demo mode. Real-mode sample records are excluded from live scheduling. Account reviews are recorded only when actually performed; no fake approval history is seeded. The seed uses relative future weekdays and skips selected fixed holidays; seed data is synthetic and not live-API verified. Seed script should not be used to restore intentionally deleted demo records on a real production database. Password hashes are salted scrypt; sessions are memory-only and expire after 8 hours.

## 12. Testing
Run `npm test`. 38 passing tests recorded locally on Node 22.16.0; coverage includes timing boundaries, invalid dates, overlap, validation, password verification, access permissions, status transitions, calendar escaping, mocked holiday success/failure/cache, seed counts, teaching imports, three-room generation, stale preview protection, account verification, migration, demo isolation, profile editing, password changes, session invalidation notification privacy, group membership access, confirmation/reschedule/cancel events, mocked schedule email delivery and retry, PWA asset HTTP responses, and HTTP workflow (201, 204, 400, 401, 403, 404, 409). Test suite uses Express if dependencies can be imported; otherwise it explicitly falls back to the native review adapter. The local run used the fallback because npm DNS access was blocked. Complete per-function positive/negative/boundary coverage is not established; expand tests as needed. [Actual output](CS05-DefenseFlow/docs/test-results.txt).

Previous premium UI test screenshot (20 tests): ![Historical test output](CS05-DefenseFlow/docs/screenshots/test-results.png)

## 13. Deployment
Render Web Service (Node 22.13+, build `npm install`, start `npm start`, health path `/api/health`). The v1.1 deployment screenshot showed a successful deployment and HTTP 200 health check. v1.4 was pushed to GitHub and GitHub Actions run #1 succeeded (commit `ebf7a32`, main branch). Local unit tests: 38 passed, 0 failed. The latest Render deployment and automatic deployment setting still require confirmation.

**CI/CD pipeline:** Local development → `npm test` → GitHub → GitHub Actions (`npm ci`, `npm test`, working directory `CS05-DefenseFlow`) → Render (After CI Checks Pass, when enabled) → live smoke tests. Workflow: https://github.com/mdrsoriano-psu-c/ELEC3-CS05-DefenseFlow/actions. Configure Render root directory `CS05-DefenseFlow`. Keep intentionally failing AI-slop tests outside the deployment gate.

 Set the environment variables from section 10 and [email verification setup](CS05-DefenseFlow/docs/EMAIL_VERIFICATION.md) **before** pushing. A free Render filesystem is ephemeral: use synthetic demo data only; do not accept real school records without durable storage. Verify health, registration approval, profile, role login, holiday API, scheduling and mobile UI. Add the confirmed URL to README, GitHub About and the sign-up sheet.

See [v1.4 notification and PWA setup](CS05-DefenseFlow/docs/NOTIFICATIONS_PWA.md) for exact rollout and smoke-test instructions.

## 14. AI Slop vs. engineered comparison
Initial baseline prompt: “Create a simple capstone defense scheduling dashboard.” A generated intentionally unreviewed baseline artifact is in `ai-slop/`; do not deploy it. The final implementation was generated and tested with ChatGPT; the group must personally review and document their own engineering changes before presenting. The baseline is not a claim of prior group work. Screenshots use matching viewport sizes. In this environment Chromium URL navigation was restricted, so the final UI was rendered with its real HTML/CSS/JS and a test bridge to the running local API, not a direct hosted browser session. Baseline screenshots are actual HTML renders. Re-capture screenshots directly from your local/deployed browser after install.

| Before desktop | After desktop |
|---|---|
| ![Before](CS05-DefenseFlow/docs/screenshots/before_desktop.png) | ![After](CS05-DefenseFlow/docs/screenshots/after_desktop.png) |
| **Before mobile** | **After mobile** |
| ![Before mobile](CS05-DefenseFlow/docs/screenshots/before_mobile.png) | ![After mobile](CS05-DefenseFlow/docs/screenshots/after_mobile.png) |

| Dimension | Baseline | Engineered |
|---|---|---|
| Code structure | Single static HTML and permissive functions | Separated frontend, routes, services, middleware, database |
| Readability | Generic labels | Task-specific names and modules |
| Validation | Accepts invalid windows | Server checks dates, duration, room, group and panel |
| Error handling | No failure feedback | JSON errors and UI notice |
| Security | No identity or authorization | Salted password hashes, cookie sessions, role checks, parameterized SQL |
| Accessibility | Unlabeled fields | Labels, focus outlines, status announcements |
| Responsiveness | Fixed-width overflow | Responsive layout; no horizontal overflow in 390×844 and 1440×900 render |
| Performance | No caching or backend | Cached holiday results, async I/O, short transactions |
| Tests | Shared contract 2/6 pass | Shared contract 6/6 pass; 30 total local tests |
| Documentation | None | README, architecture, API table, checklist |

`npm run test:slop` intentionally fails 4 tests; output in [docs/slop-test-results.txt](CS05-DefenseFlow/docs/slop-test-results.txt). The same six contract tests run in the final suite. Compare page: `/compare`.

## 15. AI usage disclosure
ChatGPT helped generate the baseline and engineered implementation, tests, design and documentation. No other named design skills were used. Real students must review, modify and understand the work, accurately disclose AI assistance, and commit their own contributions. No fabricated commits, screenshots from a hosted deployment, or instructor approval are claimed.

## 16. Contributors
Group members supplied by the user are listed below. GitHub usernames, actual contributions and group-size approval are pending confirmation (the course guide specifies at most three members). Each member must make their own genuine contributions.

| Name | GitHub username | Actual contribution |
|---|---|---|
| Mica Danielle Soriano | `mdrsoriano-psu-c` | To be confirmed |
| Maricris Panuyas | `maricrispanuyas9-ux` | To be confirmed |
| Kristine Mae Peralta | `Kmmperalta-psu-c` | To be confirmed |
| Maryrose Purugganan | `maryrosepurungganan-web` | To be confirmed |
