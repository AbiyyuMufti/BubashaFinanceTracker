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
- Run `npx tsc -b` and `npm run lint` before saying something is done. Run `npm test` too. The receipt parser still carries dev-only `console.assert` self-checks in `src/lib/finance.ts`.

## Commands

- `npm run dev` — local dev server
- `npm run build` — typecheck and build
- `npm run lint` — ESLint
- `npm test` — Vitest (run from PowerShell; from Git Bash on this machine the suite fails to load)
- `npm run update-types` — regenerate `src/types/database.d.ts` from Supabase

## Current state (prototype)

The prototype predates `docs/REQUIREMENTS.md`; where they differ, the requirements win.

- Data is in the browser's `localStorage`. **Supabase is not wired in yet.**
- `src/types/database.d.ts` describes an older draft schema (accounts, account_balance_checks, categories, budget_periods, budget_targets, budget_target_revisions, events, transactions). Treat it as a draft, not a contract.
- Entries are income or expense only. Transfers between own accounts, categories and fixed-need allocation are not built.
- Accounts are hard-coded to HSBC and BSI.

## Layout

- `src/lib/budget.ts` — the money rules as pure functions, tested in `budget.test.ts`; not yet used by any screen
- `src/lib/finance.ts` — types, money/date helpers, receipt parser, pay-period maths, `useStore` (the only place that touches storage)
- `src/components/bits.tsx` — shared pieces: `Hero`, `HeroStats`, `Money`, `Seg`, `EntryRow`, and the `card` / `field` / `label` class strings
- `src/components/ui/` — shadcn components (Base UI)
- `src/pages/` — one file per tab: `Today`, `History`, `Balances`
- `src/App.tsx` — shell, bottom tab bar, Settings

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
