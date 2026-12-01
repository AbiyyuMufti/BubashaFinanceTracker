# Design

> **Being replaced (2026-12-01).** The client rejected both prototype looks. A new direction is being chosen in stage 1b (`docs/REQUIREMENTS.md`): no orange or green identity, font Plus Jakarta Sans, references and screen behaviour in `docs/REQUIREMENTS.md` section 2. Until then, the principles below still hold; the colour, type and component details do not.

The prototype in `src/` is the reference. New screens should look like they were made by the same hand.

## Principles

1. **One number per page.** Each page opens with a single navy hero card holding its most important figure (Today: left to spend today). Everything else supports that number.
2. **Entering is the product.** Adding an entry must take seconds, one-handed, on a phone. Scan first, type second. Never add a required field without a strong reason.
3. **Pre-fill, never auto-save.** Scans and suggestions fill a form the user confirms. The app does not write money data on a guess.
4. **Phone first.** Design at 360–430 px wide in a single column (`max-w-md`). Desktop simply centres that column.
5. **Calm, not alarming.** Missing entries and overspending are stated plainly with the amount. Amber for "needs attention", red only for being over budget.
6. **Say what to do next.** Every warning carries its fix as a button ("Add the missing Rp 50.000"). Every empty state says how to fill it.
7. **Plain words.** Screen text is Indonesian, using the labels in `GLOSSARY.md`. No accounting jargon.
8. **Numbers are easy to read.** Rupiah with dot separators and no decimals (`Rp 1.250.000`), always `tabular-nums`, expenses with `-`, income with `+` in green.
9. **Private by default.** Screenshots stay on the device. No third-party services receive financial data.
10. **Works without signal.** Not in version 1: a failed save must show a message and keep what was typed.

## Colour

**Two looks are under review** (A navy, B light green), set by CSS variables in `src/index.css`. The table below describes look A.

Use the theme tokens from `src/index.css`; do not hard-code hex values.

| Role | Token / class | Use |
|---|---|---|
| Hero surface | `bg-foreground` (navy `#0d162b`) with `text-background` | The hero card only. One per page. |
| Accent | `primary` (orange `#f67125`) | Primary buttons, scan target, progress fill, active tab, the soft glow in the hero corner |
| Page | `bg-muted` | Page background |
| Card | `bg-card` | All other surfaces |
| Secondary text | `text-muted-foreground` | Labels, hints, dates |
| Good | `emerald-100` / `emerald-800`, `emerald-700` text | "All entered", income amounts |
| Attention | `amber-100` / `amber-800` | Missing entries, scan could not find a field |
| Over budget / delete | `destructive` | Negative "left today", over-budget bar, delete hover |

Navy and orange are the identity: navy carries the important number, orange marks the one thing to tap. Do not introduce further brand colours.

## Type

- Inter Variable for everything (set on the app shell).
- Hero figure: `text-[2.6rem] font-semibold tracking-tight`.
- Card title: `font-semibold` at base size. Body: `text-sm`. Labels and hints: `text-xs`.
- Sentence case everywhere. No all-caps.

## Shape and spacing

- Cards: `rounded-3xl`, `p-5`, soft shadow (the `card` class string). Inner panels and inputs: `rounded-xl` / `rounded-2xl`.
- `space-y-4` between cards. 16 px page gutter.
- Status is shown as a pill: `rounded-full px-2.5 py-1 text-xs font-medium` with an icon.

## Components (in `src/components/bits.tsx`)

- `Hero` — the one big-number card of a page.
- `Money` — rupiah input that formats while typing. Use it for every amount.
- `Seg` — segmented choice for 2–4 options (expense/income, account, filters). Prefer it over a dropdown.
- `EntryRow` — one entry in any list.
- `card`, `field`, `label` — class strings for surfaces, inputs and input labels.
- Buttons come from `src/components/ui/button.tsx`. One filled (primary) button per view; others `outline` or `ghost`.
- Icons: Phosphor (`@phosphor-icons/react`), `fill` weight for active or status, regular otherwise.

Reuse these before creating anything new. Every input has a visible label. Icon-only buttons have an `aria-label`.

## Navigation

Bottom tab bar, at most five tabs. Things done daily get a tab; everything else sits under Settings or is reached from a card.

## Pages

See section 2 of `docs/REQUIREMENTS.md`. Tabs: Hari Ini, Rencana, Riwayat, Saldo, Pengaturan, plus a sign-in screen.
