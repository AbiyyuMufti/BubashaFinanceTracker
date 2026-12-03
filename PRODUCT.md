# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One Indonesian household: a husband and wife, one login each, sharing all data. They use it at two moments: a quick check or entry right after paying (in a shop, a car, outdoors, one hand on a phone), and a calmer look at home in the evening. Normal reading needs; standard text sizes with good contrast.

## Product Purpose

Answer one question every day: **how much can we still spend today?** It replaces the household's spreadsheet from January 2027. Success is that both partners trust the daily number and enter spending within seconds of paying.

## Positioning

Built for exactly one family and its own money rules: a calendar-month plan of fixed items, a daily limit spread over the days left, personal-money rescue, and balance checks against two real banks (HSBC and BSI). No bank connection, no AI, nothing uploaded: entry is manual, helped by reading screenshots on the phone, and kept honest by comparing with the bank app.

## Operating Context

- Money moves through HSBC, BSI and cash. Indonesian banks offer no API, so every entry is typed or scanned from a bank screenshot on the device.
- The month starts with a plan (income sources and fixed items such as Listrik, Air, Bensin); daily spending comes out of what is left (Uang Harian).
- Balance checks compare the app with each bank app; a gap is fixed in one tap.
- Rules, scenarios and screens: `docs/REQUIREMENTS.md`. Screen words: `GLOSSARY.md`. Later features: `docs/BACKLOG.md`.

## Capabilities and Constraints

- Phone-first web app (React, Vite, Tailwind, shadcn), hosted on Cloudflare Pages with Supabase for data and sign-in.
- Screens are in Indonesian, using the labels in `GLOSSARY.md`; code and documents are in English.
- Money is whole rupiah (`Rp 1.250.000`, dot separators, no decimals). Dates are local, UTC+7.
- Version 1 has no offline entry (charts and comparisons are in, as Ringkasan); these and gold savings, category budgets, credit card and multi-expense simulation are in the backlog and must be designed now so they fit later without rework.
- Small CSS-only animation is in scope; it switches off when the phone asks for reduced motion.
- Free tiers only.

## Brand Commitments

- Name: **Bubasha**, the family's own abbreviation of Bubu + Baba + Ayesha. It is a family app, not a fintech brand.
- No logo yet; the client wants one and may generate it.
- The client rejects orange and green as the identity (reads as AI-made) and anything that looks like generic AI output.
- References the client liked, as taste evidence only: a teal sales CRM dashboard (hero number card first, calm cards), a black-and-white analytics dashboard (restraint, elegance), and a feature bento with glossy buttons, soft coloured shadows and gentle animation.
- Font chosen in principle: Plus Jakarta Sans, to be confirmed once seen.

## Evidence on Hand

- Real figures exist only in the client's own files (`downloads/`, never committed). All screens use sample data and must look like sample data where it matters.
- No testimonials, customers or third-party claims exist; none may be invented.

## Product Principles

1. One number per screen; everything else supports it.
2. Entering is the product: seconds, one hand, scan first.
3. Pre-fill, never auto-save money data on a guess.
4. Calm, not alarming: state the amount and the fix.
5. Private by default: nothing leaves the phone except to the household's own database.
