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
- **Start of a session:** read the newest file in `docs/handovers/` (named by date) to see where the last session stopped. Before ending a session, write a new dated handover there.
- **Follow `docs/DESIGN.md`** for every screen: design principles, colours, components and the page map.
- Run `npx tsc -b` and `npm run lint` before saying something is done. There is no test runner yet; parsing logic carries dev-only `console.assert` self-checks in `src/lib/finance.ts`.

## Commands

- `npm run dev` — local dev server
- `npm run build` — typecheck and build
- `npm run lint` — ESLint
- `npm run update-types` — regenerate `src/types/database.d.ts` from Supabase

## Current state (prototype)

- Data is in the browser's `localStorage`. **Supabase is not wired in yet.**
- `src/types/database.d.ts` describes an older draft schema (accounts, account_balance_checks, categories, budget_periods, budget_targets, budget_target_revisions, events, transactions). Treat it as a draft, not a contract.
- Entries are income or expense only. Transfers between own accounts, categories and fixed-need allocation are not built.
- Accounts are hard-coded to HSBC and BSI.

## Layout

- `src/lib/finance.ts` — types, money/date helpers, receipt parser, pay-period maths, `useStore` (the only place that touches storage)
- `src/components/bits.tsx` — shared pieces: `Hero`, `HeroStats`, `Money`, `Seg`, `EntryRow`, and the `card` / `field` / `label` class strings
- `src/components/ui/` — shadcn components (Base UI)
- `src/pages/` — one file per tab: `Today`, `History`, `Balances`
- `src/App.tsx` — shell, bottom tab bar, Settings

## Domain terms

- **Entry** — one income or expense on one account.
- **Pay period** — from payday (default the 28th) to the day before the next payday. Budgets follow pay periods, not calendar months.
- **Period budget** — what is left of the payroll after fixed needs are set aside. The user types it in.
- **Daily allowance** — (period budget − spent before today) ÷ days left including today. It rolls: underspending today raises tomorrow's.
- **Left today** — daily allowance − spent today. The headline number of the app.
- **Tracked balance** — starting balance plus all entries for an account.
- **Balance check / gap** — the user types the balance their bank app shows; gap = that − tracked balance. A negative gap is spending not entered yet.

## Decisions already made

- **No bank API.** Indonesian retail banks offer none. Entry is manual, helped by scanning screenshots, and kept honest by balance checks.
- **No AI for scanning.** Screenshots are read on-device with `tesseract.js` and plain regex (`parseReceipt`). Nothing is uploaded.
- **Money is an integer number of rupiah.** No decimals, no floats in storage.
- **Dates are local `YYYY-MM-DD` strings.** Do not use `toISOString()` for dates; it shifts the day in UTC+7.
- **Single user for now**, designed so a second household member can be added later.
- **Target:** Supabase for data and auth, Cloudflare Pages free tier for hosting, installable PWA later.
