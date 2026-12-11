# EA CE Tracker

A private, offline tracker for Enrolled Agent (EA) continuing education. It runs entirely in the browser with no build step, no dependencies, no accounts, no network requests, and no analytics. Courses and cycle dates are stored only in `localStorage` under the key `ea-ce-tracker-v1`.

**Status:** live at https://debitisleft.github.io/ea-ce-tracker/ (GitHub Pages, repo `debitisleft/ea-ce-tracker`). 20 deterministic engine tests.

## What it does

- Set the exact start and end dates of your 3-year enrollment cycle. Dates are arbitrary; the app does not assume a calendar-year cycle.
- Log courses with a date, title, optional provider, hours in 0.5-hour steps, and a category: Qualifying CE or Ethics.
- Record the optional §10.6(h) audit items per course — program number, location, instructor — and whether the certificate is on file. A separate "Audit records" panel names the courses still missing an item.
- See live progress for:
  - total hours toward 72,
  - ethics hours toward 6,
  - qualifying CE hours toward 66.
- Review a per-calendar-year table showing the 16-hour minimum and 2-ethics minimum for every year the cycle touches.
- Read a plain-language gap list covering the cycle totals and each year's minimums, plus a pass/gap status.
- Delete individual courses, export/import a JSON backup, print or save a PDF, and clear all data (with confirmation).
- Optionally fill a 3-year January 1 – December 31 window from a chosen end year. This is a convenience only; users can always type their own dates.

## Rules implemented

- **72 hours per 3-year cycle:** 66 qualifying CE hours + 6 ethics hours.
- **16 hours per calendar year**, including **at least 2 ethics hours**.
- **Excess ethics hours do not count toward the 66 qualifying hours.** Ethics counts toward total and ethics progress, never toward qualifying progress.
- **Courses outside the cycle dates are excluded** from cycle totals. A course exactly on the start or end date is included.
- **Records are scored separately from hours** (§10.6(h)(1)): sponsoring organization, qualified program number, location and certificate. A missing record never changes the hour math, and complete records never satisfy an hour minimum.
- No additional federal-tax-law sub-requirements are invented. The rules above are the full scoring model.

The app is a planning aid. Requirements may change; verify your obligation with the IRS or your credentialing body. The disclaimer stays visible in the app and in print.

## Files

- `index.html` — app shell, styles, DOM rendering and interaction.
- `engine.js` — pure scoring/aggregation logic. Works in the browser as `window.EAEngine` and in Node via `module.exports`.
- `config.js` — brand name, product name, tagline, accent color and disclaimer text.
- `tests/engine.test.js` — 20 deterministic tests using `node:assert`.
- `tools/serve.js` — optional local static preview server (no external calls).
- `package.json` — `npm test` / `node tests/engine.test.js`; `npm run dev` for the preview server.

## Run

Open `index.html` directly in a browser. No installation or build step is required.

Optional local preview:

```powershell
node tools\serve.js
# http://127.0.0.1:8125/
```

Tests:

```powershell
node tests\engine.test.js
# or
npm test
```

The test file exits non-zero if any test fails.

## Engine API

```js
const {
  REQUIREMENTS,        // {cycleHours:72, qualifyingHours:66, ethicsHours:6, annualHours:16, annualEthics:2}
  RECORDS,             // {citation, retentionYears:4, items:[...], optional:[...]}
  validateCourse,      // normalized course or throws
  validateCycle,       // {start, end} ISO dates or throws
  cycleSummary,        // (courses, cycleStart, cycleEnd) -> totals, remaining, yearly, gaps, passed
  recordStatus,        // (course) -> {complete, missing:[labels], citation}
  exportData,          // (state) -> JSON backup string
  importData,          // JSON string/object -> validated {cycle, courses}
  sortCourses,
  formatHours,
  cycleDatesForEndYear // convenience: (endYear, years=3) -> Jan 1 - Dec 31 window
} = require('./engine.js');
```

`cycleSummary` returns:

- `totalHours`, `qualifyingHours`, `ethicsHours`, `courseCount`, `excludedCount`
- `remaining: {total, qualifying, ethics}` (clamped at zero)
- `yearly: [{year, hours, ethics, qualifying, courseCount, hoursMet, ethicsMet, hoursRemaining, ethicsRemaining}]`
- `gaps: [{scope, year, kinds, message}]`
- `records: {citation, retentionYears, total, complete, incomplete:[{id, title, date, missing}]}`
- `cycleMet`, `passed`
- `cycleStart`, `cycleEnd`

## Limits

- **Annual minimums use calendar years.** Years are taken from the cycle's start and end dates. If a cycle starts or ends mid-year, the boundary years only include courses that fall inside the cycle, so those partial years can look short. The IRS's annual minimum may involve hours outside the cycle window; this tool does not model that nuance.
- **No IRS or provider integration.** Hours are entered manually; the app does not verify course approval or provider status.
- **No cloud sync.** Data lives in the browser's `localStorage`. Clearing browser data removes it, and different browsers/devices do not share it. Export a JSON backup for safekeeping.
- **Local storage is not encrypted.** Anyone with access to the browser profile can read the entries.
- **Import replaces current records.** The importer validates the cycle and every course before changing state; an invalid file leaves existing data intact.
- **Printing is browser-dependent.** Use the print dialog's "Save as PDF" option; page headers/footers are controlled by the browser.
- **Not tax or legal advice.** The tracker summarizes hours against the requirements above; it is not an IRS record and does not replace official records or professional advice.

## Privacy

- No external fonts, scripts, stylesheets, images, or network requests. The favicon is an inline data URI.
- No accounts, cookies, telemetry, or tracking.
- Export and print actions happen locally in the browser.
- `config.js` can be edited to white-label the brand name, accent color, and disclaimer without changing the logic.
