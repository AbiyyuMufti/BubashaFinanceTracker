// Money rules from docs/REQUIREMENTS.md section 1. Pure functions, whole rupiah.
// Dates are "YYYY-MM-DD", budget months "YYYY-MM"; both compare correctly as strings.

export type Item = { id: string; type: "fixed" | "daily" | "income" };
export type PlanLine = { month: string; item: string; planned: number; completed?: boolean; surplusTo?: "daily"; reserveIn?: string }; // surplusTo: a finished item's Hemat was moved into Uang Harian
export type Entry = {
	date: string;
	month: string;
	kind: "expense" | "income" | "transfer";
	amount: number;
	account: string | null; // null = paid straight from personal money
	toAccount?: string;
	item?: string;
	addToDaily?: boolean; // extra income that raises spending money
	personal?: boolean; // paid by, or topped up from, personal money
	unexplained?: boolean; // a balance check gap not yet matched by real entries (worked out by openGaps, never stored)
	recorded?: string; // when it was saved, ISO timestamp from the database; on a check's own day it says which side of the check it falls
	beforeCheck?: boolean; // recorded later, but it happened before the balance check of its day (Catat on a gap)
	fund?: string; // Dana Tahunan: a transfer sets money aside for it, an expense pays its bill from it
};
// Dana Tahunan: money gathered month by month for a later bill. due = the bill's date; none = no date (Umroh, emergency)
export type Fund = { id: string; name: string; target: number; due?: string; monthly?: number; starting: number };
export type Check = { account: string; date: string; actual: number; at?: string }; // at: when the check was saved
export type Book = {
	firstMonth: string; // nothing is carried into this month
	items: Item[];
	plan: PlanLine[]; // fixed items and income sources
	entries: Entry[];
	funds?: Fund[];
	savings?: string[]; // savings account ids
	gold?: string[]; // the gold accounts: buying gold is a transfer into one of them
	lots?: GoldLot[];
	allocations?: Allocation[];
	goldPrice?: number; // today's sell-back price per gram; none known: gold counts at cost
};
// part of savings marked for a fund; negative gives it back to free savings
// grams: gold given to the fund instead of money (client, 2026-12-08); negative gives it back to free gold
export type Allocation = { id?: string; fund: string; date: string; amount: number; grams?: number; note?: string };

const utc = (date: string) => new Date(date + "T00:00:00Z");
const day = (month: string, n: number) => `${month}-${String(n).padStart(2, "0")}`;
const daysIn = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
export const addMonths = (month: string, n: number) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const total = (es: Entry[]) => es.reduce((s, e) => s + e.amount, 0);

// income from a source paid late in a month is next month's money
export const defaultMonth = (date: string, fromSource = false) => (fromSource && +date.slice(8) >= 20 ? addMonths(date.slice(0, 7), 1) : date.slice(0, 7));

const isType = (b: Book, type: Item["type"], item?: string) => b.items.some((i) => i.id === item && i.type === type);
// what spending money pays for: daily expenses, excluding anything personal money covered
// a fund's bill is paid from the fund, never from spending money
const dailySpending = (b: Book, month: string) => b.entries.filter((e) => e.month === month && e.kind === "expense" && !e.personal && !e.fund && !isType(b, "fixed", e.item));

export function fixedLines(b: Book, month: string, today: string) {
	const ended = month < today.slice(0, 7);
	return b.items.filter((i) => i.type === "fixed").map(({ id }) => {
		const line = b.plan.find((p) => p.month === month && p.item === id);
		const payments = b.entries.filter((e) => e.month === month && e.item === id && e.kind !== "income" && !e.fund);
		const planned = line?.planned ?? 0;
		const paid = total(payments);
		const familyPaid = total(payments.filter((e) => !e.personal));
		const completed = ended || !!line?.completed;
		const toDaily = completed && line?.surplusTo === "daily";
		// what is left of a finished item (Hemat) stays set aside until it is saved or moved into Uang Harian
		const reserved = toDaily ? familyPaid : Math.max(planned, familyPaid);
		return { item: id, planned, paid, completed, account: line?.reserveIn, reserved, remaining: reserved - familyPaid, hemat: completed && !toDaily ? Math.max(0, planned - familyPaid) : 0, over: Math.max(0, familyPaid - planned) };
	});
}

// a fixed item is done when marked so, or paid exactly its plan; paid over plan stays open until marked
export const isDone = (l: { paid: number; planned: number; completed: boolean }) => l.completed || (l.planned > 0 && l.paid === l.planned);

// Hemat first covers items that went Lebih; only what is left is free to save or move into Uang Harian
export function fixedTotals(lines: ReturnType<typeof fixedLines>) {
	const hemat = lines.reduce((s, l) => s + l.hemat, 0);
	const over = lines.reduce((s, l) => s + l.over, 0);
	const covered = Math.min(hemat, over);
	return { hemat, over, covered, free: hemat - covered };
}

const monthsBetween = (from: string, to: string) => (+to.slice(0, 4) - +from.slice(0, 4)) * 12 + +to.slice(5, 7) - +from.slice(5, 7);
const billOf = (e: Entry, fund: string) => e.fund === fund && e.kind === "expense";

// A fund is a label on savings (client, 2026-12-08): money is saved through the Biaya Wajib "Nabung", then part of it is
// allocated to a fund. Money and grams of gold allocated to the fund add to it; a bill paid from it takes what is there, never below zero.
export function fundCollected(b: Book, f: Fund, before = "9999-12") {
	return Math.round(fundGrams(b, f, before) * gramWorth(b)) + fundCash(b, f, before);
}

const g4 = (g: number) => Math.round(g * 1e4) / 1e4 || 0; // grams are kept to 4 decimals; || 0 drops a "-0"
// what a gram counts for in a fund: today's sell-back price, also for past months (the price on a past day is not known;
// client, 2026-12-08); with no price known, the average cost of the gold held
export function gramWorth(b: Book) {
	if (b.goldPrice) return b.goldPrice;
	const held = heldLots(b.lots ?? []);
	const grams = held.reduce((s, l) => s + l.grams, 0);
	return grams ? held.reduce((s, l) => s + l.cost, 0) / grams : 0;
}
// grams of gold given to a fund before a month
export const fundGrams = (b: Book, f: Fund, before = "9999-12") =>
	g4((b.allocations ?? []).filter((a) => a.fund === f.id && a.date.slice(0, 7) < before).reduce((s, a) => s + (a.grams ?? 0), 0));
// gold held and given to no fund; a deleted fund's grams are free again
export const freeGrams = (b: Book) => g4(heldLots(b.lots ?? []).reduce((s, l) => s + l.grams, 0) - (b.funds ?? []).reduce((s, f) => s + fundGrams(b, f), 0));

// the cash part: allocations minus bills, in date order; on one day an allocation counts before the bill it covers
export function fundCash(b: Book, f: Fund, before = "9999-12") {
	const moves = [
		...(b.allocations ?? []).filter((a) => a.fund === f.id && a.date.slice(0, 7) < before).map((a) => ({ date: a.date, amount: a.amount, bill: false })),
		...b.entries.filter((e) => billOf(e, f.id) && e.month < before).map((e) => ({ date: e.date, amount: e.amount, bill: true })),
	].sort((x, y) => x.date.localeCompare(y.date) || +x.bill - +y.bill);
	return moves.reduce((s, m) => (m.bill ? Math.max(0, s - m.amount) : s + m.amount), f.starting);
}

// each fund's advice for a month: what is still missing spread over the months before its bill, or its fixed monthly amount.
// In the bill's month (bill not paid yet) it is whatever is still missing, so a shortfall shows before paying (client, 2026-12-08).
// Advice only: Uang Harian is income minus Biaya Wajib, and saving itself is the Biaya Wajib "Nabung"
export function fundLines(b: Book, month: string) {
	return (b.funds ?? []).map((f) => {
		const before = fundCollected(b, f, month);
		const dueMonth = f.due?.slice(0, 7);
		const left = dueMonth ? monthsBetween(month, dueMonth) : 0;
		// rounded up to a thousand rupiah, so the amount is easy to type
		const advice = !dueMonth ? (f.monthly ?? 0) : Math.ceil(Math.max(0, f.target - before) / Math.max(1, left) / 1000) * 1000;
		const worth = gramWorth(b);
		const allocated = (b.allocations ?? []).filter((a) => a.fund === f.id && a.date.slice(0, 7) === month).reduce((s, a) => s + a.amount + Math.round((a.grams ?? 0) * worth), 0);
		const bills = b.entries.filter((e) => e.month === month && billOf(e, f.id));
		const bill = bills.reduce((s, e) => s + e.amount, 0);
		// money that paid a bill this month does not count as saving for the next one; no advice, no checkmark
		const kept = Math.max(0, allocated - bill);
		return { fund: f.id, advice, allocated, kept, done: advice > 0 && kept >= advice, due: dueMonth === month, bill, billDate: bills.at(-1)?.date };
	});
}

// what the fund needs in each month from this one until its bill: this month's advice (or what is kept, if more),
// then the rest spread evenly. thisMonth: a simulated amount for this month instead
export function fundPlan(b: Book, f: Fund, month: string, thisMonth?: number) {
	const dueMonth = f.due?.slice(0, 7);
	if (!dueMonth || dueMonth <= month) return [];
	const line = fundLines({ ...b, funds: [f] }, month)[0];
	const now = thisMonth ?? Math.max(line.advice, line.kept);
	const months: string[] = [];
	for (let m = month; m < dueMonth; m = addMonths(m, 1)) months.push(m);
	// what the fund holds without this month's saving (after any bill paid this month)
	const before = fundCollected(b, f, addMonths(month, 1)) - line.kept;
	const later = months.length > 1 ? Math.ceil(Math.max(0, f.target - before - now) / (months.length - 1) / 1000) * 1000 : 0;
	return months.map((m, i) => ({ month: m, amount: i === 0 ? now : later }));
}

// the fund at each month end, gold at today's price, from its first money until this month
export function fundTrend(b: Book, f: Fund, month: string) {
	const starts = (b.allocations ?? []).filter((a) => a.fund === f.id).map((a) => a.date).sort();
	const out: { month: string; total: number }[] = [];
	for (let m = starts[0]?.slice(0, 7) ?? month; m <= month; m = addMonths(m, 1)) out.push({ month: m, total: fundCollected(b, f, addMonths(m, 1)) });
	return out;
}

// everything that went into or out of a fund, newest first
export function fundHistory(b: Book, f: Fund) {
	return [
		...(b.allocations ?? []).filter((a) => a.fund === f.id).map((a) =>
			a.grams ? { date: a.date, kind: "emas" as const, amount: Math.round(a.grams * gramWorth(b)), note: `${Math.abs(a.grams).toLocaleString("id-ID")} g` } : { date: a.date, kind: "alokasi" as const, amount: a.amount, note: a.note ?? "" },
		),
		...b.entries.filter((e) => billOf(e, f.id)).map((e) => ({ date: e.date, kind: "tagihan" as const, amount: -e.amount, note: "" })),
	].sort((x, y) => y.date.localeCompare(x.date) || (x.kind === "tagihan" ? -1 : 1));
}

// gold bought with spending money (not from savings) is saved money: it leaves Uang Harian
const goldSaved = (b: Book, month: string) =>
	b.entries.filter((e) => e.month === month && e.kind === "transfer" && (b.gold ?? []).includes(e.toAccount ?? "") && !(b.savings ?? []).includes(e.account ?? "")).reduce((s, e) => s + e.amount, 0);

function monthMoney(b: Book, month: string, today: string, carriedIn: number) {
	const entries = b.entries.filter((e) => e.month === month);
	const incomes = entries.filter((e) => e.kind === "income");
	// each source counts as planned until something is recorded for it
	const income = b.items
		.filter((i) => i.type === "income")
		.reduce((s, { id }) => {
			const received = incomes.filter((e) => e.item === id);
			return s + (received.length ? total(received) : (b.plan.find((p) => p.month === month && p.item === id)?.planned ?? 0));
		}, 0);
	const extra = total(incomes.filter((e) => !isType(b, "income", e.item) && (e.addToDaily || e.personal)));
	const lines = fixedLines(b, month, today);
	const fixed = fixedTotals(lines);
	const reserved = lines.reduce((s, l) => s + l.reserved, 0) - fixed.covered;
	const gold = goldSaved(b, month);
	const spendingMoney = income + extra + carriedIn - reserved - gold;
	const spent = total(dailySpending(b, month));
	return {
		income,
		extra,
		reserved,
		gold, // gold bought with spending money
		hemat: fixed.free, // Hemat of finished fixed items, not yet saved or moved into Uang Harian
		carriedIn, // negative = borrowed by an earlier month
		spendingMoney,
		spent,
		left: spendingMoney - spent, // carried to next month
		personalHelp: total(entries.filter((e) => e.personal && e.kind !== "transfer")),
	};
}

export function monthSummary(b: Book, month: string, today: string) {
	let carried = 0;
	for (let m = b.firstMonth; m < month; m = addMonths(m, 1)) carried = monthMoney(b, m, today, carried).left;
	return monthMoney(b, month, today, carried);
}

export function limits(b: Book, today: string) {
	const month = today.slice(0, 7);
	const { spendingMoney, left } = monthSummary(b, month, today);
	const spending = dailySpending(b, month);
	const days = daysIn(month);
	const dom = +today.slice(8);

	const spentToday = total(spending.filter((e) => e.date === today));
	const todayLimit = Math.floor((spendingMoney - total(spending) + spentToday) / (days - dom + 1));

	// Monday to Sunday, cut at the month's edges
	const monday = dom - ((utc(today).getUTCDay() + 6) % 7);
	const first = Math.max(1, monday);
	const start = day(month, first);
	const end = day(month, Math.min(days, monday + 6));
	const spentWeek = total(spending.filter((e) => e.date >= start && e.date <= end));
	const weekDays = Math.min(days, monday + 6) - first + 1;
	const weekLimit = Math.floor(((spendingMoney - total(spending) + spentWeek) * weekDays) / (days - first + 1));

	return { todayLimit, leftToday: todayLimit - spentToday, weekLimit, spentWeek, leftWeek: weekLimit - spentWeek, leftMonth: left };
}

// a day as Hari Ini showed it that evening: entries dated later do not change it
export function dayResult(b: Book, date: string) {
	const l = limits({ ...b, entries: b.entries.filter((e) => e.date <= date) }, date);
	return { limit: l.todayLimit, spent: l.todayLimit - l.leftToday, left: l.leftToday };
}

export const balance =(entries: Entry[], account: string, starting: number) =>
	entries.reduce((s, e) => {
		if (e.account === account) s += e.kind === "income" ? e.amount : -e.amount;
		if (e.kind === "transfer" && e.toAccount === account) s += e.amount;
		return s;
	}, starting);

// what the bank balance at a check already includes: everything dated earlier, and on the check's day what was saved
// before it or marked as having happened before it (timestamps from the database compare as strings)
const counted = (e: Entry, c: Check) => !e.unexplained && (e.date < c.date || (e.date === c.date && (!e.recorded || !c.at || e.beforeCheck || e.recorded <= c.at)));

// bank balance minus the app's balance at that check; negative = money left that no entry explains yet
export const checkGap = (entries: Entry[], starting: number, c: Check) => c.actual - balance(entries.filter((e) => counted(e, c)), c.account, starting);

// the open gap of each account from its newest check, worked out again from the entries every time:
// recording, editing or deleting an older entry moves the gap with it. It counts on the check's day like any entry.
export function openGaps(entries: Entry[], starting: Record<string, number>, checks: Check[]): Entry[] {
	return checks.flatMap((c) => {
		const gap = checkGap(entries, starting[c.account] ?? 0, c);
		return gap ? [{ date: c.date, month: c.date.slice(0, 7), kind: gap < 0 ? "expense" : "income", amount: Math.abs(gap), account: c.account, unexplained: true } satisfies Entry] : [];
	});
}

// where the month ends if the days left are spent like the days so far; outDay = the day the money runs out
// today is still to come: the pace comes from finished days, and today costs at least what is already spent
export function projection(spent: number, spentToday: number, money: number, dom: number, days: number) {
	const before = spent - spentToday;
	const pace = dom > 1 ? before / (dom - 1) : spentToday;
	const today = Math.max(spentToday, pace);
	const end = Math.round(before + today + pace * (days - dom));
	if (end <= money) return { end, outDay: null };
	if (before + today > money) return { end, outDay: pace > 0 ? Math.min(dom, Math.max(1, Math.ceil(money / pace))) : dom };
	return { end, outDay: dom + Math.ceil((money - before - today) / pace) };
}

export type PlanRow = { date: string; amount: number; note: string };

// the rest of this month if every day costs `usual` and each planned row comes on top of it
export function planAhead(money: number, spent: number, today: string, usual: number, rows: PlanRow[]) {
	const month = today.slice(0, 7);
	const days = daysIn(month);
	const points: { day: number; limit: number; extra: number; total: number; base: number }[] = [];
	let total = spent;
	let base = spent;
	let outDay: number | null = null;
	for (let d = +today.slice(8) + 1; d <= days; d++) {
		const limit = Math.floor((money - total) / (days - d + 1));
		const extra = rows.filter((r) => r.date === day(month, d)).reduce((s, r) => s + r.amount, 0);
		total += usual + extra;
		base += usual;
		if (total > money) outDay ??= d;
		points.push({ day: d, limit, extra, total, base });
	}
	// the most a usual day can cost and still end the month with every row paid
	const safe = points.length ? Math.max(0, Math.floor((money - spent - points.reduce((s, p) => s + p.extra, 0)) / points.length)) : 0;
	return { points, end: total, outDay, safe };
}

// a saved plan is dropped one month after its last date
export const planExpired = (rows: PlanRow[], today: string) => {
	const last = rows.map((r) => r.date).sort().at(-1);
	return !last || `${addMonths(last.slice(0, 7), 1)}${last.slice(7)}` < today;
};

// a month with no plan of its own starts as a copy of the month before it
export function fillPlan(plan: PlanLine[], firstMonth: string, through: string) {
	const all = [...plan];
	for (let m = addMonths(firstMonth, 1); m <= through; m = addMonths(m, 1)) {
		if (all.some((p) => p.month === m)) continue;
		const prev = addMonths(m, -1);
		all.push(...all.filter((p) => p.month === prev).map((p) => ({ month: m, item: p.item, planned: p.planned, reserveIn: p.reserveIn })));
	}
	return all;
}

// what one daily purchase today would do; nothing is saved
export function simulate(b: Book, today: string, amount: number) {
	const purchase: Entry = { date: today, month: today.slice(0, 7), kind: "expense", amount, account: null };
	const after = { ...b, entries: [...b.entries, purchase] };
	const next = new Date(utc(today).getTime() + 864e5).toISOString().slice(0, 10);
	const side = (book: Book) => ({ ...limits(book, today), tomorrowLimit: limits(book, next).todayLimit });
	return { before: side(b), after: side(after) };
}

// Gold: each purchase is a lot; it is worth grams × today's sell-back price
// entry: the purchase transfer; none for gold owned before the app
// account: the gold account it is held in (client, 2026-12-08: selling depends on it)
export type GoldLot = { id: string; date: string; grams: number; cost: number; account?: string; entry?: string; soldOn?: string; soldFor?: number };
export const heldLots = (lots: GoldLot[], on = "9999-12-31") => lots.filter((l) => l.date <= on && !(l.soldOn && l.soldOn <= on));

// total assets at each month's end: every account but gold, plus gold at what it cost (its value on a past day is not known)
export function assetTrend(entries: Entry[], accounts: { id: string; starting: number }[], lots: GoldLot[], months: string[]) {
	return months.map((month) => {
		const end = `${month}-31`;
		const upTo = entries.filter((e) => e.date <= end);
		const cash = accounts.reduce((s, a) => s + balance(upTo, a.id, a.starting), 0);
		return { month, total: cash + heldLots(lots, end).reduce((s, l) => s + l.cost, 0) };
	});
}
