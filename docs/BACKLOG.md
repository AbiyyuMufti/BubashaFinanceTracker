# Backlog

Wanted, not built in version 1. (On 2026-12-03 the client started the version 1 build without designing the rest of these first.) **Every item is designed now** (stage 1b in `docs/REQUIREMENTS.md`): its screens, components and place in the navigation are in the design, so building it later adds no redesign.

- **Navigation for savings** (agreed 2026-12-03): no sixth tab. "Saldo" becomes one tab with a switch Rekening | Tabungan; sinking funds (Kontrakan) and gold live under Tabungan.
- **Sinking funds**: see "Version 1.1" below.
- **Gold savings** (built in 1.1, Aset › Emas): grams bought, purchase price, today's buy and sell price, gain or loss, grouped by savings goal.
- **Charts** (Ringkasan, designed in the prototype): week, month projection, spending donut. **In version 1** (2026-12-03). The balance trend chart was dropped.
- **Comparisons**: month against last month by category and fixed items against plan are in Ringkasan. Week against week and a monthly overview are not designed.
- **Warning when spending set-aside money** (offered, not decided).
- **Category budgets**: an optional monthly target for daily categories that shows progress and never changes limits.
- **Credit card**: bill due dates, instalments and fees.
- **Offline entry**: save without signal and sync later.

Animation moved into version 1 on 2026-12-01: small CSS-only effects, off when the phone asks for reduced motion.

## Version 1.1 (client, 2026-12-06; designed and built 2026-12-08: see `docs/REQUIREMENTS.md`)

- **Sinking funds**: money gathered for a later bill (house rent, yearly vehicle tax, later Ayesha's school fees), with target, due date and progress. The bill is paid from the savings account and does not lower Uang Harian. The client says this still needs a design, so design it before building (this overrides the "designed" note at the top for this item).

## Parked ideas (not designed; exception to the rule above)

- **Looser days (weekend limit)** (parked 2026-12-03, "not needed now"): the client spends more at weekends. Proposed: pick the days and an extra rupiah amount per day (suggested Saturday and Sunday, +20.000); the same Uang Harian is redistributed, so ordinary days get a little less. Set in Pengaturan with a live preview; Hari Ini, week limit, Simulasi, Rencana belanja and Target would follow. A fixed multiplier was rejected as too rigid and too large a gap.
- **Self-set real daily limit** (option B, 2026-12-03): a stricter limit chosen by hand on Hari Ini, with the difference set aside. Only the simulation version (editable daily spending in Rencana belanja) was built.

## Phone notes (feedback and ideas taken in chat, to review at the PC)

Newest first. Each note: date, type (bug, change, idea, question), the client's words in short, and a plain summary. Nothing here is decided or built until the client says so. No real amounts and no screenshots go in the repo.

### 2026-12-08 (from the phone)

- **Idea, loading indicator on scan.** After a screenshot is picked there is a short gap while the image is read, before the entry form shows the amount and category. Wanted: a loading icon in that gap so it is clear the app is working. (Small. Place: wherever the scan starts, `EntryForm` or the scan button.)
- **Change, category picker.** The category list is long and is the default Safari dropdown, which is awkward to navigate. Wanted: a new design that makes it quick to find a category (to be designed with the client before building; ideas to discuss: searchable list, grouped sheet, recent or most-used first). Needs an entry in `docs/DESIGN.md` when decided.
- **Question, does a scan detect Pindah Buku?** Answer, checked in `parseReceipt` (`src/lib/finance.ts`): **no.** It only returns Pengeluaran or Pemasukan, so a transfer between the two households' own accounts is read as an expense, which wrongly lowers Uang Harian (or as income if the received screen is scanned). Possible fix to discuss: the receipt shows the destination account number; if it matches one of our own accounts (as `pickAccount` already matches the paying account by its last digits), open the form as Pindah Buku with both accounts filled. Not decided, not built.
