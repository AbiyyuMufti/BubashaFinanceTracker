# Version 1 requirements and plan

Status: approved for building 2026-11-30; **updated 2026-12-03** from the client's prototype reviews; the client **approved the design and the start of version 1.0.0** that day. The prototype in `src/` and `docs/DESIGN.md` show the current look; `docs/screens.html` is the older mock-up and is out of date.

## 0. What version 1 is

A phone web app in Indonesian for one household (husband and wife, one login each) that answers every day: **how much can I still spend today?** It replaces the spreadsheet from January 2027. Data is shared; both see everything.

In: sign-in, monthly plan of fixed items, daily/weekly/monthly limits, entries with screenshot scan, transfers, balance checks, history with a monthly summary, money set aside per account, CSV download, a one-purchase simulation.

Ringkasan (charts and comparisons) is **in version 1** (decided 2026-12-03).

Out (see `docs/BACKLOG.md`): offline entry, gold, credit card features, tracking what personal money is spent on, a language switch.

Added 2026-12-03: importing spreadsheet history, done once by Claude (not an app feature), possibly from August 2026. The first real month is decided after checking the imported totals (see `docs/DATABASE.md` part 4).

## 1. Money rules

Words and their screen labels are defined in `GLOSSARY.md`.

- A **budget month** is a calendar month. Every entry has a date and a budget month (the same by default). Income from an income source dated the 20th or later defaults to the next month.
- Each **item** is fixed (Biaya Wajib: money set aside), daily, or an **income source** (Gaji, side income). Personal money, savings and investments are fixed items.
- Each income source has its own planned amount per month. Its recorded income replaces its own plan only.
- **Reserved** for a fixed item = the larger of planned and paid. Finishing an item (or the month ending) does **not** release what is left.
- **Hemat** = planned - paid on a finished item. It first covers items that went **Lebih** (paid above plan); only the rest is free. Free Hemat stays set aside and does not change any limit until the client chooses, per item: **Tabung** (a transfer under that item, which counts as paid) or **Ke Uang Harian** (the item's reserved becomes what was paid; can be undone in the current month).
- **Lebih** not covered by Hemat lowers Uang Harian at once.
- **Uang Harian** of a month = income sources (each planned until recorded) + extra income ticked "add" + result carried from last month - total reserved.
- **Carried to next month** = Uang Harian - daily spending. Negative shows as "borrowed from next month". Positive shows as "left from last month". Nothing is carried into the first real month (January 2027).
- **Today's limit** = (Uang Harian - daily spending before today) / days left including today, rounded down. **Left today** = limit - spent today.
- **Week limit** (Monday to Sunday, cut at the month's edges) = (Uang Harian - daily spending before the week) / days from week start to month end × days in the week.
- **Transfers** move money between accounts and are not spending. A transfer to savings can pay a fixed item.
- **Personal money rescue:** an expense can be "paid with personal money". It is recorded on its item but never counted against Uang Harian, and is not shown on its own card; it reads as a normal expense. Extra money found by a balance check can be recorded as "from personal money" in one tap, which raises Uang Harian.
- **Credit card** (owned, never used yet): no special handling. If used, add it as an account; a purchase is a normal expense and paying the bill is a transfer.
- **Lending:** an ordinary daily expense. The repayment is income ticked "add".

- **Set aside per account:** each fixed item names the account that holds its money, chosen while planning. **Free** in an account = balance - money still reserved there. Savings accounts are not counted. A new month copies these choices.
- **Owner:** every account belongs to husband or wife (shown as Baba and Bubu, editable). Spending belongs to the owner of the account it came from. The daily limit is one number for both.
- **Dana Tahunan (1.1, reworked with the client 2026-12-08):** saving is the Biaya Wajib **Nabung** (a monthly amount, paid by a transfer into savings), so **Uang Harian = Pemasukan − Biaya Wajib**; funds never lower it. A fund (target and bill date, or no date and a monthly amount) is a **label on savings**: an **allocation** marks part of free savings for it (no money moves; a negative allocation gives it back), or grams of free gold (client, 2026-12-08: held gold is one pool of grams; **Emas bebas** = grams held − grams given to funds; Alokasikan has a Tunai | Emas switch). **Advice** for a month = (target − what the fund holds before that month, its gold at today's sell-back price, or at cost while no price is known; client, 2026-12-08) / months until the bill month, rounded up to 1.000. In the bill month (bill not paid yet) the advice is whatever is still missing, so the card shows "Jatuh tempo bulan ini · cukup ✓" or "· kurang …" (client, 2026-12-08); after the bill is paid the card shows "Lunas … ✓ · mulai tabungan <next year>" and the next cycle's advice starts. After a Nabung payment the app offers to allocate the advice. **Tabungan bebas** = savings accounts' balance − cash in funds. The bill is an expense from savings marked "Dibayar dari: Dana …": it never touches Uang Harian or Biaya Wajib and does not ask "Sudah lunas?". A bill above the fund's cash asks where the rest comes from: **Uang Harian** (records an extra Nabung of the rest into savings, allocated to the fund, so Uang Harian drops by it) or **Tabungan bebas** (nothing more; the fund empties, never below zero). Paying a new bill moves the fund's date one year on and makes the amount its new target.
- **Gold (1.1):** bought gold is a lot (date, grams, cost, optional fund) held in one **gold account** (client, 2026-12-08: Emas Baba (BSI), Emas Bubu (BSI), later e.g. physical gold; added in Pengaturan › Rekening with "Rekening emas"; kept out of the money account lists). Buying is a transfer into that gold account (Beli emas "Disimpan di"), selling a transfer out of it. The Emas tab shows each gold account's grams, cost → worth and gain, folding open to its purchases. Its worth is grams × BSI's sell-back price, fetched from a free community source and kept 2 hours; without a price, cost is used. Gold bought from savings changes nothing in Uang Harian; bought from a spending account it lowers Uang Harian (saved, not spent; shown as "Beli emas" under Rencana's big number). Grams given to a fund count toward its target at today's sell-back price (cost while no price is known: the average cost per gram of the gold held). Beli emas "Untuk" gives the new grams to that fund. Selling a purchase takes free gold first; grams free gold cannot cover come from one fund the seller picks, and that fund keeps the matching share of the money as cash. Gain or loss is shown per purchase and in total on the Emas tab only, never per fund.
- **Projection** (current month, from day 3): today still counts as a day to come (client, 2026-12-08). Pace = spent before today / finished days. Projection = spent before today + today (the pace, or what today already cost if that is more) + pace x days after today. **Target** = Uang Harian spread evenly over the month. **Solution** (shown when the projection is over) = today's limit as on Hari Ini, "mulai hari ini"; once today is already over that limit, "Hari ini sudah lebih Z" and (Uang Harian - spent) / days after today, "mulai besok".

(Extra income = income that has no income source.)

## 2. Screens (phone first, `docs/DESIGN.md` style)

All screen text is Indonesian. `docs/screens.html` shows each screen.

| Tab | Big number | Contents |
|---|---|---|
| **Hari Ini** | Sisa hari ini | Under it: left this month, spent this week, left this week. A short Hemat/Lebih line with tomorrow's limit and how it moved. Free money per person (tap for accounts; zero is hidden). Open balance gap; reminder if no balance check for 5 days. The day's entries. Arrows step to earlier days of the month, with the same Hemat/Lebih line. One **+** button: Catat, Pindai struk, and Simulasi (today only). While a screenshot is read, a full-screen "Membaca gambar…" with a spinner. A scanned transfer whose receiving account number ends with one of our accounts' digits opens as **Pindah Buku** to that account (client, 2026-12-08); the form still has to be saved by hand. In the entry form, Kategori (and Sumber Pemasukan, the Pindah Buku Biaya Wajib, Riwayat's filter) opens a sheet: search, "Sering dipakai" (the 6 most used), then every category under its group |
| **Rencana** | Uang Harian | Month switcher (up to next month; a future month names the month it carries from, e.g. "+ Sisa Des" and "Perkiraan: sisa Des masih bisa berubah sampai akhir Des"); pass shows items paid, free Hemat and uncovered Lebih; short strips under it (same style as Hari Ini) show free Hemat and how many items have no account. Income sources. Biaya Wajib list with search; each row shows status, Hemat, Lebih or "Belum dialokasikan". Item sheet: planned amount, account that holds it, Pindah Buku to that account, Simpan, Bayar, Tandai selesai (only after a payment), Tabung / Ke Uang Harian. The planned amount is locked once paid, finished, or in a past month (income: once received). The account choice is hidden once paid in full or finished. Under the big number, one line each with the amount right-aligned: Pemasukan, Biaya Wajib, Beli emas (if any), Sisa/Pinjam bulan lalu (1.1). Below Biaya Wajib: "Jatuh tempo bulan ini" (funds whose bill is this month; tap = prefilled bill), then a "Dana Tahunan ›" card opening the fund page: each fund's allocation and advice this month with status, progress, Alokasikan (from free savings, or give back) and Bayar tagihan (prefilled bill) only; changing and deleting sit behind a small "Ubah dana" link (client: keep the fund sheet about Alokasikan and Bayar). Deleting a fund moves nothing: its cash counts as free savings again and its gold as free gold, and the delete prompt says so; + Tambah Dana Tahunan |
| **Riwayat** | Sisa Uang Harian | Month switcher, up to the current month (a future month has no history; client, 2026-12-08); spent, Biaya Wajib paid, money in; free money per person (current month); chips Semua, Biaya Wajib, Uang Harian, Pemasukan and a filter icon (date range, category, account) on one row; entries by day, 20 at a time with "Muat lagi" |
| **Aset** (was Saldo) | Total Aset (accounts + gold at today's price), month-end trend once there are 3 month ends or more (client, 2026-12-08), change from last month | Switch Rekening | Tabungan | Emas. **Rekening** as before. **Tabungan**: one card per Dana Tahunan (gathered, target, advice per month, months left, cash and gold) and the savings accounts with cash in funds and "tabungan bebas". **Emas**: grams, worth, cost, gain; BSI buy and sell-back price per gram with its date; "Dibagi ke": grams and worth per fund and Bebas; purchases in one card (count, cost → worth and gain) that folds open on a tap to list every purchase, newest first; each purchase has an arrow to its breakdown (bought, grams, cost total and per gram, worth at sell-back, gain or loss in rupiah and %) "Jual emas ini" and "Hapus, salah catat"; + Beli emas, where "Dari rekening" can be "Sudah punya (dibeli sebelum Bubasha)": the lot only, no money movement (it still counts toward its fund and Total Aset). Per account: balance and last check; **Sesuai** saves a matching check in one tap; **Sesuaikan** takes the bank app balance and opens a gap; Pindah Buku |
| **Ringkasan** | Aman / Hati-hati / Boros | Month switcher (past months are for evaluation only). Week bars, stepping back by arrows or swipe. Proyeksi Bulan Ini: spent, Target, projection, solution, one short message. Donut "Pemakaian ke mana": tapping a slice highlights it; the list below drills down group, category, entries. Per kategori: the title is a drop-down (Uang Harian, Biaya Wajib, Dana Tahunan; client chose mockup E). Dana Tahunan: "Disisihkan bulan ini", then every fund with what was set aside this month against its advice, a bar, and gathered against target with the bill month; a note that funds do not lower Uang Harian. Uang Harian against last month, or Biaya Wajib against plan as "paid / plan" with a check mark when the item is done: marked done, or paid exactly the plan (paid over plan stays open, with a red "!" in Rencana, until marked done). Done and paid exactly the plan shows the amount once. Rencana uses the same rule. After a Biaya Wajib payment, "Sudah lunas bulan ini?" is asked only when the item is not done by this rule |
| **Pengaturan** (gear icon) | none | Accounts (name and owner; "Tambah rekening" opens a popup for name, owner and starting balance, which cannot be changed after saving: money forgotten there is recorded as income), names for husband and wife, Kategori, download all data (CSV), reset sample data (prototype only), who is signed in, sign out |
| **Kategori** (from Pengaturan or Rencana) | none | The permanent list in groups; add, rename, archive; mark each as fixed, daily or income source |

**Editing an entry:** swipe the row left, then tap **Ubah**. A plain tap does nothing, so entries are not changed by accident.

**Balance gap:** after Sesuaikan the difference waits at the top of Hari Ini and Riwayat. It is never stored: it is the newest bank check minus the entries before that check (everything dated earlier; on the check's day, what was saved before it or recorded through the gap's Catat). So recording, editing or deleting an older entry moves the gap at once (client, 2026-12-07). Catat on a gap starts on the check's date. Red after 3 days; "Lupa, catat sebagai lain-lain" records the rest as Lain-lain. An outgoing gap lowers Uang Harian on the check's day (confirmed by the client 2026-12-03; the card says so).

**Paying a fixed item.** Any expense on a fixed item counts toward its plan. The form shows the remaining amount and warns before saving if the payment goes over. After saving, the app asks "Sudah lunas bulan ini?" (Ya, selesai / Belum).

**Simulation:** type one amount and see left today, this week and this month, tomorrow's limit, and whether it borrows from next month. Nothing is saved unless turned into an entry.

**Rencana belanja** (button under Proyeksi): rows of date, amount and note for later days of this month, with a chart (spending so far, a "Hari ini" mark, then with and without the plan), the day money runs out or what is left, and the daily limit on each row's date. A day without a row counts as the average daily spending so far (today's limit before day 3); a row comes on top of it. That daily figure can be changed; "Pakai yang aman" fills the most per day that still pays every row. It is saved with the scenario and never changes the real limit. Rows can be saved as named scenarios and loaded again; results are recalculated from current data. A past date shows "Kedaluwarsa" and is not counted. A scenario is deleted one month after its last date, or by hand. Nothing enters the books.

**Long lists.** Only Riwayat pages. Sign-in is a separate screen: tap Baba or Bubu, then the password (client's choice 2026-12-03; revisit if the app is ever made public).

## 3. Database (Supabase)

The detailed design and the client's decisions are in `docs/DATABASE.md`; it wins over the table below.

Money is whole rupiah (`bigint`). Dates are `date`. Balances and limits are calculated, never stored.

| Table | Holds |
|---|---|
| `households` | name, first real month |
| `members` | login → household, display name (Baba, Bubu), husband or wife |
| `accounts` | name, owner (member), savings or not, starting balance, archived |
| `items` | name, group, fixed, daily or income, order, archived |
| `plan_lines` | month, fixed item or income source, planned amount, completed at, account holding the money, Hemat moved to Uang Harian |
| `entries` | date, budget month, kind (expense, income, transfer), amount, account, to-account, item, add-to-Uang-Harian, personal money, note, who |
| `scenarios` | name, rows of date, amount and note; shared by the household |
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
| 1b. Design | The whole design before more building: visual direction, `docs/DESIGN.md` (colours, type Plus Jakarta Sans, components, motion) and every screen, including the backlog features, so later features fit without rework. Then the prototype is rebuilt on it | Pick a direction; approve the screens |
| 2. Online skeleton | Database, security, sign-in, Cloudflare Pages deploy, daily keep-alive job | Log in to Supabase CLI, connect Cloudflare to GitHub, create the two logins |
| 2b. Past data | Import the spreadsheet history and check totals | Provide the files and the starting balances; pick the first real month |
| 3. Daily use | Rencana and Hari Ini, including scan | Enter December's plan; send 3 or 4 bank screenshots with account numbers blurred |
| 4. The rest | Riwayat, Saldo, Ringkasan, Pengaturan, Indonesian labels | Both use it on their phones |
| 5. Trial | Fix what December shows | Compare with the spreadsheet; go live January 2027 |

Version 1.1 (built 2026-12-08): Dana Tahunan and Aset with gold. Mock-ups: `docs/sinking-fund.html`, `docs/assets.html`. Still after: offline (`docs/BACKLOG.md`).

## 5. Test scenarios

Base: December 2026, salary 10.000.000, fixed plan 6.000.000 (Bensin 1.000.000 of it), so Uang Harian is 4.000.000.

| # | Situation | Expected |
|---|---|---|
| 1 | 1 Dec, nothing spent | Today 129.032, week (1-6 Dec) 774.193, month 4.000.000 |
| 2 | Spend 200.000 on 1 Dec | Left today -70.968; on 2 Dec the limit is 126.666 |
| 3 | Bensin paid 600.000 | Uang Harian stays 4.000.000 |
| 4 | Bensin paid 1.100.000 in total | 3.900.000 |
| 5 | Bensin paid 900.000, then Complete; then "Ke Uang Harian" | 4.000.000 with Hemat 100.000; then 4.100.000 |
| 6 | Daily spending 4.500.000 by month end | December: borrowed 500.000; January starts 500.000 lower |
| 7 | Daily spending 3.700.000 by month end | January starts 300.000 higher |
| 8 | Salary recorded 28 Dec for January | December unchanged |
| 9 | Transfer between two accounts | Both balances move; Uang Harian unchanged |
| 10 | Expense 100.000 paid with personal money | Item shows it; Uang Harian unchanged |
| 11 | Bonus not ticked, then ticked | Unchanged, then higher by the bonus |
| 12 | Bank app shows 50.000 less than the app | Sesuaikan opens a gap; one tap pre-fills the missing expense |
| 13 | Wife adds an entry | Husband sees it with her name |
| 14 | Not signed in, or a login outside the household | Sees and changes nothing |
| 15 | Save fails (no internet) | Clear message; the typed entry is kept |
| 16 | Entry at 00:30 Jakarta time | Dated that day, not the day before |
| 17 | Two income sources, only one received | The received one counts as recorded, the other as planned |
| 18 | Simulate 200.000 on 1 Dec, nothing spent | Today -70.968, week 574.193, month 3.800.000, tomorrow 126.666; nothing saved |
| 19 | Air planned 100.000, paid 100.000, then Pay 100.000 again | Warning before saving: 100.000 over, Uang Harian down 100.000; saving allowed |
| 20 | Pay saved | "Sudah lunas bulan ini?"; Ya marks Complete, Belum leaves it open |
| 21 | Normal entry with category Air | Counts toward Air's plan; form shows Air's remaining |
| 22 | Bank app matches, tap Sesuai | Check saved with today's date, no typing; "Terakhir dicocokkan hari ini" |
| 23 | Last balance check 5 days ago | Reminder on Hari Ini |
| 24 | 45 entries in a month | Riwayat shows 20, "Muat lagi" shows 20 more; filter by category shows only that category |
| 25 | Bensin paid 900.000 and finished; another item 120.000 over | Hemat covers 100.000; Uang Harian 3.980.000 |
| 26 | 600.000 set aside in an account holding 1.000.000 | Free 400.000; paying the item from that account leaves free unchanged |
| 27 | Item has a payment | Its planned amount cannot be edited |
| 28 | Tap an entry; then swipe it left | Nothing; then "Ubah" opens the form |
| 29 | Spent 1.000.000 in the first 4 days, morning of day 5 of 31, nothing yet today, Uang Harian 4.000.000 | Projection 7.750.000, runs out day 16, solution starts today; with 600.000 already spent today: 8.100.000, day 15, solution starts tomorrow |

## Known risks

- No offline entry in version 1.
- Supabase's free tier pauses a project after about a week without use. A daily Cloudflare cron job queries the database to prevent it; no laptop script.
- Scanning has never been tried on a real bank screenshot.
- The free tier is not a backup; use the CSV download monthly.
