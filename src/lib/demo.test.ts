import { expect, it } from "vitest";
import { balance, fundLines } from "./budget";
import { demo, DEMO_TODAY } from "./demo";

const d = demo();

it("the demo household is consistent", () => {
	const ids = new Set(d.categories.map((c) => c.id));
	expect(d.entries.every((e) => !e.item || ids.has(e.item))).toBe(true);
	expect(d.entries.every((e) => e.date <= DEMO_TODAY && e.month >= d.firstMonth)).toBe(true);
	expect(d.entries.every((e) => !e.fund || d.funds.some((f) => f.id === e.fund))).toBe(true);
	expect(new Set(d.entries.map((e) => e.month)).size).toBe(4);
	expect(d.plan.every((p) => ids.has(p.item))).toBe(true);
});

it("no account goes below zero, so the balances look real", () => {
	for (const a of d.accounts) {
		let b = a.starting;
		for (const e of d.entries) {
			b = balance([e], a.id, b);
			expect(b, `${a.name} on ${e.date}`).toBeGreaterThanOrEqual(0);
		}
	}
});

it("the funds show the cases the demo is for", () => {
	const book = { firstMonth: d.firstMonth, items: d.categories, plan: d.plan, entries: d.entries, funds: d.funds, allocations: d.allocations };
	const lines = fundLines(book, "2026-12");
	expect(lines.find((l) => l.fund === "pajak")?.done).toBe(false); // advice, not yet kept enough
	expect(lines.find((l) => l.fund === "pajak")?.kept).toBe(500_000);
	expect(lines.find((l) => l.fund === "sekolah")?.kept).toBe(0); // nothing set aside this month yet
	expect(fundLines(book, "2026-10").find((l) => l.fund === "asuransi")?.bill).toBe(2_400_000); // a bill paid from a fund
});
