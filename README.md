# EA CE Tracker

A private, offline tool for Enrolled Agents (and other credentialed tax professionals) to track continuing-education hours against their annual and 3-year cycle minimums. No dependencies; entries stay in the visitor's browser (localStorage); privacy-first aggregate analytics only.

**Status:** built and live 2026-12-09 — https://debitisleft.github.io/ea-ce-tracker/ (public repo `debitisleft/ea-ce-tracker`, GitHub Pages, verified HTTP 200). 13/13 engine tests pass.

## Why this exists

Enrolled Agents must complete 72 hours of IRS-approved continuing education per 3-year enrollment cycle, with a minimum of 16 hours per year including 2 hours of ethics or professional conduct (Circular 230 §10.6(e)). Most EAs track this in a spreadsheet or the provider's portal. A focused, private tracker gives them an at-a-glance view of what they've done and what's left, with a print/PDF summary for their records.

It also fits Debit Is Left's tax-professional audience and can later monetize via CE provider referral links.

## What it does

- Add CE entries: date, provider, title, hours, and category (ethics vs. qualifying CE).
- Quick set: pick the year the cycle ends and the app fills a 3-year Jan 1 - Dec 31 window, so nobody has to type dates from memory. It makes no claim about which year is correct; the hint tells users to check their PTIN account.
- Live progress bars for the 3-year cycle total (72h), ethics (6h), and qualifying CE (66h), plus per-year annual minimum (16h) and ethics minimum (2h).
- Detects met/unmet minimums and shows hours remaining per year.
- Editable requirements (cycle length, cycle hours, annual minimum, ethics minimum, cycle end year) for non-EA credentials.
- Filter entries by year, delete entries, export/import JSON backup, print/PDF summary.
- White-label via `config.js` (firm name, product name, tagline, accent color).

## Files

- `index.html` — app shell, styles, rendering.
- `engine.js` — deterministic aggregation engine (hours, ethics, annual/cycle minimums).
- `config.js` — white-label branding and requirement presets.
- `tests/engine.test.js` — 13 deterministic engine tests.
- `package.json` — `node tests/engine.test.js`; `node tools/serve.js` for a local preview.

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

1. ~~Deploy to GitHub Pages~~ — live at `https://debitisleft.github.io/ea-ce-tracker/`.
2. ~~Publish a launch note on Debit Is Left~~ — post 621 live: https://debitisleft.com/ea-ce-tracker/ (published 2026-12-09).
3. Validate demand with a handful of tax professionals before adding features (e.g., provider directory, reminders). Owner-gated on an outreach channel.
4. Seasonal distribution 2026-12-10: rules guide "EA Continuing Education: What Actually Has to Be Done by December 31" at https://debitisleft.com/ea-ce-december-31-deadline/ (post 624, cited to 31 CFR 10.6). The launch post, the tools hub, and the tracker footer all link to it. 13/13 tests still pass after the footer edit.
