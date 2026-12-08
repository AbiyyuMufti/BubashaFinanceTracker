# Database design (draft for review)

Status: **reviewed, decisions in part 4; applied to Supabase on 2026-12-03; the app does not use it yet.** 2026-12-03. Preview in VS Code with `Ctrl+Shift+V`.

How to review (about 15 minutes): read part 3 and ask "is anything I do missing?", answer part 4, skim part 1.

## 1. ERD

Every table except `households` also has `household_id`. Those lines are left out to keep the picture readable.

```mermaid
erDiagram
    households ||--|{ members : "has"
    households ||--o{ accounts : "has"
    households ||--o{ items : "has"
    households ||--o{ scenarios : "has"
    members ||--o{ accounts : "owns"
    members ||--o{ entries : "recorded"
    members ||--o{ balance_checks : "did"
    items ||--o{ plan_lines : "planned in"
    items |o--o{ entries : "categorises"
    accounts |o--o{ plan_lines : "holds money for"
    accounts |o--o{ entries : "paid from"
    accounts |o--o{ entries : "transferred to"
    accounts ||--o{ balance_checks : "checked"

    households {
        uuid id PK
        text name
        text first_month
    }
    members {
        uuid id PK
        uuid user_id "login, empty until created"
        text role "husband or wife"
        text display_name
    }
    accounts {
        uuid id PK
        uuid owner_id FK
        text name
        bigint starting_balance
        bool is_savings
        bool archived
    }
    items {
        uuid id PK
        text name
        text group_name
        text type "fixed, daily, income"
        int sort_order
        bool is_fallback "the Lain-lain item"
        bool archived
    }
    plan_lines {
        text month PK
        uuid item_id PK
        bigint planned
        timestamptz completed_at
        bool released "Hemat moved to Uang Harian"
        uuid reserve_account_id FK
    }
    entries {
        uuid id PK
        date date
        text budget_month
        text kind "expense, income, transfer"
        bigint amount
        uuid account_id FK "empty means personal money"
        uuid to_account_id FK
        uuid item_id FK
        bool add_to_daily
        bool personal
        bool before_check "happened before the balance check of its day"
        text note
        uuid member_id FK
        timestamptz created_at
    }
    balance_checks {
        uuid id PK
        uuid account_id FK
        date date
        bigint actual_balance
        uuid member_id FK
        timestamptz created_at
    }
    scenarios {
        uuid id PK
        text name
        jsonb rows "date, amount, note"
        bigint daily
    }
```

## 2. Tables in plain words

Example values are made up.

| Table | One row is | Example |
|---|---|---|
| `households` | Your family. Only one row | Bubasha, first real month 2027-01 |
| `members` | A person | Baba, husband |
| `accounts` | A bank account or cash | BSI, owned by Bubu, starting balance 1.000.000, not savings |
| `items` | A category | Listrik, group Tagihan, fixed |
| `plan_lines` | One fixed item or income source in one month | 2027-01, Listrik, 300.000, money kept in BSI, not finished |
| `entries` | One movement of money | 5 Jan, expense, 85.000, Tunai, Makan Harian, "Makan siang" |
| `balance_checks` | One time you compared with the bank app | BSI, 7 Jan, 290.000 |
| `scenarios` | One saved Rencana belanja | "Lebaran": 20 Jan, 400.000, "Kue" |

**Not stored, always calculated:** account balances, today's and week limits, Uang Harian, Hemat, Lebih, carried amounts. A wrong entry that you fix therefore corrects everything by itself.

**Rules the database enforces:**

- Only your two logins can read or write. Public sign-up is off.
- A row cannot point to another household's account or item.
- Amounts are whole rupiah. An entry's amount is above zero.
- A transfer needs a destination account; other kinds cannot have one.
- A category or account with history cannot be deleted, only archived. A category's type cannot change once used.

**Later features** (sinking funds, gold) get their own tables that point to `items` or `accounts`. Nothing is added for them now.

## 3. Queries, screen by screen

### The approach

When the app opens, it reads your household's data once. All screens then calculate from that copy using the money rules already written and tested (`src/lib/budget.ts`). The database stores and protects; it does no money math.

Why: the limits depend on every month since January (carried amounts) and the balances on every entry ever, so most screens need nearly everything anyway.

### Read on opening (and again when you return to the app)

| What | Which rows |
|---|---|
| Household, members, accounts, categories | all |
| Plan lines | all months |
| Entries | all, newest first, fetched 1.000 at a time (Supabase's usual maximum per request) |
| Balance checks | all; the app shows the latest per account |
| Scenarios | all; expired ones are deleted |

Expected size: about 150 entries a month, so about 1.800 a year. **Limit of this approach:** around 5.000 entries (about 3 years) opening may feel slow. The fix then is a stored total per closed month, without changing the screens.

### What each screen reads and writes

| Screen | Shows (calculated from the copy) | Your action | What is written |
|---|---|---|---|
| **Sign in** | | Email and password | Nothing (Supabase handles it) |
| **Hari Ini** | Limits, day's entries, free money, open gaps (worked out from the newest check, never stored) | + Catat or scan, then Simpan | Add entry (Catat on a gap sets `before_check`) |
| | | "Lupa, catat sebagai lain-lain" | Add a Lain-lain entry for the gap, `before_check` set |
| | | Simulasi | Nothing |
| **Entry form** | | Edit (swipe, Ubah) | Update that entry |
| | | Delete | Remove that entry |
| | | "Ya, selesai" after paying | Mark the plan line finished |
| **Rencana** | Uang Harian, items with status | First open in a new month (automatic) | Copy last month's lines (amount and account), once |
| | | Change amount or account, Simpan | Update the plan line |
| | | Add or remove an item for the month | Add or delete the plan line |
| | | Tandai selesai / Buka lagi | Set or clear `completed_at` |
| | | Ke Uang Harian / Batalkan | Set or clear `released` |
| | | Bayar, Tabung, Pindah Buku, Catat diterima | Add entry |
| **Rencana belanja** | Projection with your rows | Save / delete a plan | Add, update or delete a scenario |
| **Riwayat** | Month's entries, filters, 20 at a time | Filter, search, Muat lagi | Nothing (already loaded) |
| **Saldo** | Balances, last check | Sesuai | Add balance check |
| | | Sesuaikan | Add balance check (the gap follows from it) |
| **Ringkasan** | Charts and comparisons | Switch month or week | Nothing |
| **Pengaturan** | | Add or edit account, change names | Add or update `accounts`, `members` |
| | | Download CSV | Nothing |
| **Kategori** | | Add, rename, archive | Add or update `items` |

"In one step" means the database does all of it or none of it, so a lost signal cannot leave half a change. These two cases are small database functions; everything else is a plain add, update or delete.

### Without signal

Version 1 cannot save offline. A failed save shows an error and keeps what you typed.

## 4. Decisions (client, 2026-12-03)

1. **Another phone's changes** appear when the app is opened or returned to (or refreshed). No live updates.
2. **Both editing the same record:** the last save wins. No locking now; it can be added later with a "last changed" time on each record.
3. **A deleted entry** is gone for good.
4. **The 8 old tables are deleted.** Count their rows and ask once more just before running.
5. **A new month** gets its own copy of the previous month's plan the first time the app is opened in that month; later changes to the older month do not affect it. Before then it is a preview, and editing the preview creates the copy.

Saving offline is not needed in version 1.

**Past data:** after the database and sign-in work, Claude imports the spreadsheet history, possibly from August 2026. Still open, decided after checking the imported totals: count carried amounts from August, or show history only and count from January (recommended). Account balances need each account's balance before August, or today's real balance to work back from. Real files and amounts never enter the repo.

## 5. Version 1.1: Dana Tahunan and gold (2026-12-08)

Migration `20261208000001_funds_gold.sql`, additive only (the version 1 app still works on it).

| Table or column | One row is | Notes |
|---|---|---|
| `funds` | One Dana Tahunan | `target`, `due_date` (empty = no date), `monthly` (for a fund without a date), `starting` (gathered before the app), `archived` |
| `entries.fund_id` | | An expense with a fund is its bill, paid from the fund. Never on income |
| `fund_allocations` | Part of savings, or grams of gold, marked for a fund | `fund_id`, `date`, `amount` or `grams` (one of them, the other 0; negative gives it back), `note`, `lot_id` (made by buying or selling that lot; deleted with it). Migrations `20261208000002_fund_allocations.sql`, `20261208000003_gold_allocations.sql` (which turned every lot's `fund_id` into gram rows) |
| `accounts.is_gold` | | Gold accounts (savings), kept out of money account lists. One was created by `20261208000001`; `20261208000004_gold_accounts.sql` allows several and adds `gold_lots.account_id` (where a purchase is held); `buy_gold(..., p_gold)` buys into one, `sell_gold` sells out of the lot's own |
| `gold_lots` | One gold purchase | `grams`, `cost`, `fund_id` (kept, no longer read: grams go to funds through `fund_allocations`), `buy_entry_id` (deleting that transfer deletes the lot; empty for gold owned before the app), `sold_on`/`sold_for`/`sell_entry_id` |
| `buy_gold(...)`, `sell_gold(...)` | | Save the transfer and the lot in one step; `buy_gold` with no account saves only the lot (gold owned before the app). `buy_gold` marks the transfer with the fund only when the money came from a spending account (`p_set_aside`), and with a fund gives it the grams. `sell_gold(..., p_fund, p_grams)` takes those grams from the fund and gives it that share of the money |

Nothing about funds is stored that can be worked out: set-asides, gathered amounts and gold worth are calculated in `src/lib/budget.ts` (`fundLines`, `fundCollected`, `assetTrend`). The gold price is not stored; the phone keeps the last one for 2 hours (`src/lib/gold.ts`).
