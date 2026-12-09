# EA CE Tracker

A private, offline tool for Enrolled Agents (and other credentialed tax professionals) to track continuing-education hours against their annual and 3-year cycle minimums. No dependencies, no tracking, no network calls — entries stay in the visitor's browser (localStorage).

**Status:** built 2026-12-09; deploy pending.

## Why this exists

Enrolled Agents must complete 72 hours of IRS-approved continuing education per 3-year enrollment cycle, with a minimum of 16 hours per year including 2 hours of ethics or professional conduct (Circular 230 §10.6(e)). Most EAs track this in a spreadsheet or the provider's portal. A focused, private tracker gives them an at-a-glance view of what they've done and what's left, with a print/PDF summary for their records.

It also fits Debit Is Left's tax-professional audience and can later monetize via CE provider referral links.

## What it does

- Add CE entries: year, date, provider, title, hours, and category (ethics vs. federal tax vs. other).
- Live progress bars for the 3-year cycle total (72h) and per-year annual minimum (16h) and ethics minimum (2h).
- Detects met/unmet minimums and shows hours remaining per year.
- Editable requirements (cycle length, cycle hours, annual minimum, ethics minimum, cycle end year) for non-EA credentials.
- Filter entries by year, delete entries, export/import JSON backup, print/PDF summary.
- White-label via `config.js` (firm name, product name, tagline, accent color).

## Files

- `index.html` — app shell, styles, rendering.
- `engine.js` — deterministic aggregation engine (hours, ethics, annual/cycle minimums).
- `config.js` — white-label branding and requirement presets.
- `tests/engine.test.js` — 10 deterministic engine tests.
- `package.json` — `node tests/engine.test.js`.

## Run

Open `index.html` in a browser. No build step. Entries persist in localStorage.

Tests:

```powershell
node tests\engine.test.js
```

## Requirements source

Default preset reflects IRS Circular 230 §10.6(e): 72 hours per 3-year enrollment cycle, minimum 16 hours per year including 2 hours ethics/professional conduct. This is informational and may change; the in-app disclaimer directs users to verify with the IRS. The tracker is a personal planning aid, not an IRS record and not tax/legal/professional advice.

## Commercial model (hypothesis)

- Free lead magnet on Debit Is Left for the tax-professional audience.
- Later: CE provider referral/affiliate links on a "where to earn hours" panel (requires spend/partnership authority, not yet provisioned).
- White-label version for CPA/EA associations and continuing-education providers.

## Next steps

1. Deploy to GitHub Pages.
2. Publish a launch note on Debit Is Left once the tool is live.
3. Validate demand with a handful of tax professionals before adding features (e.g., provider directory, reminders).
