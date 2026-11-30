# Version 1 requirements and plan

Status: **approved for building** (2026-11-30), including the visual style at the top of `docs/screens.html`.

## 0. What version 1 is

A phone web app in Indonesian for one household (husband and wife, one login each) that answers every day: **how much can I still spend today?** It replaces the spreadsheet from January 2027. Data is shared; both see everything.

In: sign-in, monthly plan of fixed items, daily/weekly/monthly limits, entries with screenshot scan, transfers, balance checks, history with a monthly summary, CSV download, a one-purchase simulation.

Out (see `docs/BACKLOG.md`): charts, planning several future expenses, period comparisons, animation, offline entry, gold, credit card features, tracking what personal money is spent on, importing spreadsheet history, a language switch.

## 1. Money rules

Words and their screen labels are defined in `GLOSSARY.md`.

- A **budget month** is a calendar month. Every entry has a date and a budget month (the same by default). Income from an income source dated the 20th or later defaults to the next month.
- Each **item** is fixed (money set aside), daily, or an **income source** (Gaji, side income). Personal money, savings and investments are fixed items.
- Each income source has its own planned amount per month. Its recorded income replaces its own plan only.
- **Reserved** for a fixed item = what was paid if marked complete or the month has ended, otherwise the larger of planned and paid.
- **Uang Harian** of a month = income sources (each planned until recorded) + extra income ticked "add" + result carried from last month - total reserved.
- **Carried to next month** = Uang Harian - daily spending. Negative shows as "borrowed from next month". Positive shows as "left from last month". Nothing is carried into the first real month (January 2027).
- **Today's limit** = (Uang Harian - daily spending before today) / days left including today, rounded down. **Left today** = limit - spent today.
- **Week limit** (Monday to Sunday, cut at the month's edges) = (Uang Harian - daily spending before the week) / days from week start to month end × days in the week.
- **Transfers** move money between accounts and are not spending. A transfer to savings can pay a fixed item.
- **Personal money rescue:** an expense can be "paid with personal money". It is recorded on its item but never counted against Uang Harian, and the month shows the help. Extra money found by a balance check can be recorded as "from personal money" in one tap, which raises Uang Harian.
- **Credit card** (owned, never used yet): no special handling. If used, add it as an account; a purchase is a normal expense and paying the bill is a transfer.
- **Lending:** an ordinary daily expense. The repayment is income ticked "add".

(Extra income = income that has no income source.)

## 2. Screens (phone first, `docs/DESIGN.md` style)

All screen text is Indonesian. `docs/screens.html` shows each screen.

| Tab | Big number | Contents |
|---|---|---|
| **Hari Ini** | Sisa hari ini | Week and month remaining; add, scan or simulate; today's entries; reminder if no balance check for 7 days |
| **Rencana** | Uang Harian | Month switcher (this, next); planned income per source; fixed items with planned, paid, Pay, Complete; add or remove them from the plan by picking categories. A new month copies the last plan |
| **Riwayat** | Spent this month | Month switcher; summary (income, fixed, daily, carried or borrowed, personal help); entries by day; edit and delete |
| **Saldo** | Total balance | Per account: balance, bank app balance, gap and one-tap fix; transfer |
| **Pengaturan** | none | Accounts, Kategori, download all data (CSV), sign out |
| **Kategori** (inside Pengaturan, shortcut on Rencana) | none | The permanent list in groups; add, rename, archive; mark each as fixed, daily or income source |

**Simulation:** type one amount and see left today, this week and this month, tomorrow's limit, and whether it borrows from next month. Nothing is saved unless turned into an entry.

Entering an expense: amount, item, account, save. Date, budget month and note are pre-filled or optional. Sign-in is a separate screen: email and password.

## 3. Database (Supabase)

Money is whole rupiah (`bigint`). Dates are `date`. Balances and limits are calculated, never stored.

| Table | Holds |
|---|---|
| `households` | name, first real month |
| `members` | login → household, display name |
| `accounts` | name, starting balance, archived |
| `items` | name, group, fixed, daily or income, order, archived |
| `plan_lines` | month, fixed item or income source, planned amount, completed at |
| `entries` | date, budget month, kind (expense, income, transfer), amount, account, to-account, item, add-to-Uang-Harian, personal money, note, who |
| `balance_checks` | account, date, bank app balance, who |

- Row level security on every table: only members of the household can read or write. Public sign-up is off.
- References must stay inside one household.
- Items and accounts with history are archived, not deleted. An item's fixed/daily type cannot change once used.
- The schema lives in `supabase/migrations/`; `src/types/database.d.ts` is regenerated from it.
- The existing tables are dropped (client approved starting clean; confirmed again just before running).
- Seed: active items from the spreadsheet and the accounts, with no account numbers or amounts in the repo.

## 4. Build steps

Each stage ends with Claude testing in a browser, then a short check by the client.

| Stage | Claude builds | Client does |
|---|---|---|
| 1. Money rules | Calculations in `src/lib/budget.ts` with Vitest tests (done) | nothing |
| 2. Online skeleton | Database, security, sign-in, Cloudflare Pages deploy, daily keep-alive job | Log in to Supabase CLI, connect Cloudflare to GitHub, create the two logins |
| 3. Daily use | Rencana and Hari Ini, including scan | Enter December's plan; send 3 or 4 bank screenshots with account numbers blurred |
| 4. The rest | Riwayat, Saldo, Pengaturan, Indonesian labels | Both use it on their phones |
| 5. Trial | Fix what December shows | Compare with the spreadsheet; go live January 2027 |

After version 1: charts, then comparisons, then offline and gold (`docs/BACKLOG.md`).

## 5. Test scenarios

Base: December 2026, salary 10.000.000, fixed plan 6.000.000 (Bensin 1.000.000 of it), so Uang Harian is 4.000.000.

| # | Situation | Expected |
|---|---|---|
| 1 | 1 Dec, nothing spent | Today 129.032, week (1-6 Dec) 774.193, month 4.000.000 |
| 2 | Spend 200.000 on 1 Dec | Left today -70.968; on 2 Dec the limit is 126.666 |
| 3 | Bensin paid 600.000 | Uang Harian stays 4.000.000 |
| 4 | Bensin paid 1.100.000 in total | 3.900.000 |
| 5 | Bensin paid 900.000, then Complete | 4.100.000 |
| 6 | Daily spending 4.500.000 by month end | December: borrowed 500.000; January starts 500.000 lower |
| 7 | Daily spending 3.700.000 by month end | January starts 300.000 higher |
| 8 | Salary recorded 28 Dec for January | December unchanged |
| 9 | Transfer between two accounts | Both balances move; Uang Harian unchanged |
| 10 | Expense 100.000 paid with personal money | Item shows it; Uang Harian unchanged; help shows 100.000 |
| 11 | Bonus not ticked, then ticked | Unchanged, then higher by the bonus |
| 12 | Bank app shows 50.000 less than the app | Gap shown; one tap pre-fills the missing expense |
| 13 | Wife adds an entry | Husband sees it with her name |
| 14 | Not signed in, or a login outside the household | Sees and changes nothing |
| 15 | Save fails (no internet) | Clear message; the typed entry is kept |
| 16 | Entry at 00:30 Jakarta time | Dated that day, not the day before |
| 17 | Two income sources, only one received | The received one counts as recorded, the other as planned |
| 18 | Simulate 200.000 on 1 Dec, nothing spent | Today -70.968, week 574.193, month 3.800.000, tomorrow 126.666; nothing saved |

## Known risks

- No offline entry in version 1.
- Supabase's free tier pauses a project after about a week without use. A daily Cloudflare cron job queries the database to prevent it; no laptop script.
- Scanning has never been tried on a real bank screenshot.
- The free tier is not a backup; use the CSV download monthly.
