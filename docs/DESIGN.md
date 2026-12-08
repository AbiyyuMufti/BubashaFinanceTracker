# Design

The look is **Boarding Pass** (chosen 2026-12-01). The prototype in `src/` is the reference; new screens should look made by the same hand.

## Principles

1. **One number per page.** Each page opens with one pass holding its most important figure.
2. **Entering is the product.** Seconds, one hand, on a phone.
3. **Pre-fill, never auto-save.** Money data is never written on a guess.
4. **Phone first.** 360-430 px, single column (`max-w-md`).
5. **Calm, not alarming.** State the amount and the fix. Amber needs attention, red is over budget, green is saved or safe.
6. **Short messages.** Prefer a figure with an arrow or colour over a sentence.
7. **Plain words.** Indonesian labels from `GLOSSARY.md`; no accounting jargon on screen.
8. **Readable numbers.** `Rp 1.250.000`, tabular figures, `−` for money out, `+` in green for money in.
9. **Hard to change by accident.** Editing needs a swipe; paid amounts are locked.
10. **Private by default.** Screenshots stay on the phone.

## Colour (tokens in `src/index.css`)

| Role | Token | Value |
|---|---|---|
| Page | `background` | `#f4f5f7` |
| Card | `card` | white |
| Ink, pass, primary button | `primary` | navy `#0f172a` |
| Secondary text | `muted-foreground` | `#64748b` |
| Safe, Hemat | `good`, `good-soft` | green |
| Attention | `amber`, `amber-soft`, `amber-ink` | amber |
| Over, delete | `destructive`, `destructive-soft` | red |

Navy is the identity. Amber and green are status colours only. The donut has its own list (`COLORS` in `Summary.tsx`).

## Type and shape

- Plus Jakarta Sans. Pass figure 40 px extrabold; small headings uppercase extrabold (`caps`); body `text-sm`; hints `text-xs`.
- Cards `rounded-[14px]` with a soft shadow; buttons and chips fully round; 14 px between cards.
- Small CSS-only motion, off with reduced motion.

## Components (`src/components/bits.tsx`)

| Component | Use |
|---|---|
| `Pass` | The one big number of a page, with up to three figures on the stub |
| `Stepper` | Previous and next day or month inside the pass |
| `Money` | Every rupiah input |
| `Seg` (`small`), `Chip` | Choices and filters |
| `Sheet` | Anything that slides up from the bottom |
| `CategoryPicker` (`EntryForm.tsx`) | Every category choice: a field that opens a sheet with search, "Sering dipakai" chips and the groups (option A, 2026-12-08) |
| `Bar`, `StatusDot` | Progress and fixed-item status |
| `EntryRow`, `Swipe` | An entry; swipe left reveals Ubah |
| `AccountsCard` | Free money per person, tap for accounts |
| `GapCard` | An open balance gap |
| `card`, `field`, `label`, `button`, `primary`, `caps` | Shared class strings |

Icons: Phosphor, `fill` for active or status. Icon-only buttons have an `aria-label`; every input has a label.

## Charts

Hand-drawn SVG, no chart library. One donut (spending by group); tapping selects, the list drills down.

## Navigation

Five tabs: Hari Ini, Rencana, Riwayat, Aset (was Saldo until 1.1), Ringkasan. Rencana › Dana Tahunan is a page inside Rencana (card at the bottom), not a tab; Aset has a switch Rekening | Tabungan | Emas. Pengaturan is the gear icon. Screen contents: `docs/REQUIREMENTS.md` section 2.
