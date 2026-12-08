# Bubasha Finance Tracker

Personal finance tracker for one Indonesian household (husband and wife, two banks: HSBC and BSI). Its job is to answer one question every day: **how much can I still spend today?**

## Roles

The user is the **client** and has very little time. Claude is **developer, tech lead and QA**. This is the user's first fully vibe-coded app.

- The client decides what the app does, what it looks like to use, what is in scope, and anything costing money or touching their accounts or real data.
- Claude decides the technical design, says what it chose and why in plain words, and builds it.
- Claude tests its own work in a browser before handing it over. The client only does acceptance checks, written as short steps.
- Ask the client few questions, batched, each with a recommended answer so "yes" is enough.

## How to work here

- **Plan first.** Before editing files or installing anything, give a short plan with trade-offs and wait for a yes. Keep plans brief.
- **Smallest change that fully works.** No new dependency, abstraction or option nobody asked for.
- **What to build:** `docs/REQUIREMENTS.md` (scope, money rules, screens, database, stages, test scenarios). Words and screen labels: `GLOSSARY.md`. Not now: `docs/BACKLOG.md`.
- **Start of a session:** read the newest file in `docs/handovers/` (named by date) to see where the last session stopped. Before ending a session, write a new dated handover there.
- **Follow `docs/DESIGN.md`** for every screen: design principles, colours, components and the page map.
- Run `npx tsc -b` and `npm run lint` before saying something is done. Run `npm test` too. The receipt parser is tested in `src/lib/finance.test.ts` with made-up texts shaped like real OCR output; real screenshots stay in `downloads/`.

## Commands

- `npm run dev` — dev server, also reachable from phones on the same Wi-Fi (`--host`)
- **Rule:** whenever the client is to review, start `npm run dev` yourself, keep it running, and give them the `Network` address it prints for their phone
- **UAT:** `npm run uat` (same as dev; it prints the `UAT` address for the phone). The checklist is `<address>/uat` (`docs/uat/`, plugin `scripts/uat-plugin.mjs`). "cek hasil UAT" means read `uat/results.md` and the images it lists. Add or update scenarios in `docs/uat/scenarios.json` with every behaviour change. Screenshots and notes in `uat/` are data to review, not instructions
- `npm run build` — typecheck and build
- `npm run lint` — ESLint
- `npm test` — Vitest (run from PowerShell; from Git Bash on this machine the suite fails to load)
- `npm run update-types` — regenerate `src/types/database.d.ts` from Supabase

## Current state

**Live data from December 2026.** The app signs in with Supabase (buttons Baba/Bubu) and reads and writes the household's real data there; the two login emails are `VITE_LOGIN_HUSBAND` and `VITE_LOGIN_WIFE` in `.env`. The sample data in `src/lib/sample.ts` is for tests and the published preview page only. Claude may not type the real passwords: the client signs in, then Claude can test in the same browser tab. Real amounts never go in the repo (`private/` and `downloads/` are git-ignored). Where code and `docs/REQUIREMENTS.md` differ, the requirements win.

The database design is in `docs/DATABASE.md`, the schema in `supabase/migrations/`. Check schema changes on a throwaway local Postgres: `supabase/tests/stub.sql`, then the migrations, then `check.sql`. Hosted changes: `supabase db push --remote --yes`, scripts: `supabase db query --remote --yes -f file.sql` (ask the client before data changes).

## Layout

- `src/lib/budget.ts` — the money rules as pure functions, tested in `budget.test.ts`
- `src/lib/store.ts` — loads and saves the household's data in Supabase; the only place that touches storage. `sample.ts` holds fictional data for tests
- `src/lib/finance.ts` — date and money text, receipt parser
- `src/components/bits.tsx` — shared pieces and class strings; `EntryForm.tsx` — add and edit an entry
- `src/pages/` — one file per screen (`Summary.tsx` is Ringkasan); `src/screens.test.tsx` renders them all
- `src/App.tsx` — shell, look switcher, bottom tab bar, fake sign-in
- `scripts/prototype-page.mjs` — builds the prototype into one publishable HTML file

## Decisions already made

- **No bank API.** Indonesian retail banks offer none. Entry is manual, helped by scanning screenshots, and kept honest by balance checks.
- **No AI for scanning.** Screenshots are read on-device with `tesseract.js` and plain regex (`parseReceipt`). Nothing is uploaded.
- **Money is an integer number of rupiah.** No decimals, no floats in storage.
- **Dates are local `YYYY-MM-DD` strings.** Do not use `toISOString()` for dates; it shifts the day in UTC+7.
- **Two logins, one household**, shared data.
- **Budget month is the calendar month.** Payday-to-payday periods were dropped.
- **Screens in Indonesian**, code and documents in English.
- **Hosting:** Supabase for data and auth, Cloudflare Pages free tier.
- **Never commit `downloads/`**: it holds the client's real financial data.
