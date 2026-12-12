# Scheduling update — DefenseFlow

## Panel import
1. Sign in as a panel member. Open **Panel availability**.
2. Download the CSV template. Open it in Excel, retain `date,start,end` header, and enter dates as `YYYY-MM-DD` and times as `HH:MM` in 24-hour format. Save as CSV (UTF-8). Import supports CSV only, not XLSX/PDF or weekly recurring timetables. Each date must include all classes or other busy commitments; a date with both times blank means no busy commitments. Dates not listed are unchanged. A new date without explicit availability is not considered free.
3. Upload and confirm. The server calculates free periods within 08:00–17:00 and replaces availability for those dates only. Any conflict with existing pending, approved or completed defenses rejects the whole import. You can still add manual free hours if they do not overlap imported teaching times.

## Automatic scheduling
1. Register a new group as a student (the seeded groups already have defenses).
2. Sign in as coordinator; select **Schedule defense**, set a range of up to 31 days and a duration (30/45/60/90/120 minutes).
3. Preview schedule: it checks published free windows, Philippine national holiday data, existing bookings, weekdays and three rooms. It uses 15-minute start increments, skips elapsed same-day start times and lunch 12:00–13:00.
4. Save pending schedules, then review/approve in Overview. The server recomputes the preview before saving; outdated plans must be regenerated. Groups with no valid slot are listed as unscheduled. Existing pending/approved/completed groups are not generated again. The earliest-fit heuristic assigns one panelist per defense (as in the original app); it is not a mathematical optimum or multi-panel committee scheduler.
5. The only new room choices are Room 1, Room 2, Room 3, displayed as Capstone Defense Room 1–3 in the form. Existing records with other room labels are preserved, not silently changed. Their time windows are blocked from new bookings until a coordinator moves them to valid rooms.

## Theme
Sun and moon icons switch themes across workspace, login, architecture and comparison pages. Accessible button labels and localStorage preference are retained.

## Update existing local project safely
Back up your current project, especially `.env` and `data/` (SQLite database). Stop the server before copying. Extract the new ZIP into a separate folder. Copy `src`, `public`, `test`, `docs`, `README.md` and `package.json` into your current project only after backing up your own edits. Do not overwrite or delete `.env` or `data/`. The database adds the `teaching_imports` table with `CREATE TABLE IF NOT EXISTS`; existing tables are not dropped. `npm install`, `npm test`, `npm run dev`. Do not reseed existing live data unnecessarily. Fresh installations may run `npm run seed` for sample data. 

## Verification
30 automated Node tests passed locally using the native review adapter when Express is unavailable. External holiday requests mocked in tests; actual upstream availability and normal Express deployment require verification. The prior screenshots and UI evidence describe the previous premium UI revision; direct Chromium navigation to the local server was blocked by administrator policy, so the new UI was not browser-verified. JavaScript syntax and HTTP integration tests passed. GitHub and deployment were not changed.
