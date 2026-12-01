// Money rules from docs/REQUIREMENTS.md section 1. Pure functions, whole rupiah.
// Dates are "YYYY-MM-DD", budget months "YYYY-MM"; both compare correctly as strings.

export type Item = { id: string; type: "fixed" | "daily" | "income" };
export type PlanLine = { month: string; item: string; planned: number; completed?: boolean };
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
	unexplained?: boolean; // a balance check gap not yet matched by real entries
};
export type Book = {
	firstMonth: string; // nothing is carried into this month
	items: Item[];
	plan: PlanLine[]; // fixed items and income sources
	entries: Entry[];
};

const utc = (date: string) => new Date(date + "T00:00:00Z");
const day = (month: string, n: number) => `${month}-${String(n).padStart(2, "0")}`;
const daysIn = (month: string) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
export const addMonths = (month: string, n: number) => new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1)).toISOString().slice(0, 7);
const total = (es: Entry[]) => es.reduce((s, e) => s + e.amount, 0);

// income from a source paid late in a month is next month's money
export const defaultMonth = (date: string, fromSource = false) => (fromSource && +date.slice(8) >= 20 ? addMonths(date.slice(0, 7), 1) : date.slice(0, 7));

const isType = (b: Book, type: Item["type"], item?: string) => b.items.some((i) => i.id === item && i.type === type);
// what spending money pays for: daily expenses, excluding anything personal money covered
const dailySpending = (b: Book, month: string) => b.entries.filter((e) => e.month === month && e.kind === "expense" && !e.personal && !isType(b, "fixed", e.item));

export function fixedLines(b: Book, month: string, today: string) {
	const ended = month < today.slice(0, 7);
	return b.items.filter((i) => i.type === "fixed").map(({ id }) => {
		const line = b.plan.find((p) => p.month === month && p.item === id);
		const payments = b.entries.filter((e) => e.month === month && e.item === id && e.kind !== "income");
		const planned = line?.planned ?? 0;
		const paid = total(payments);
		const familyPaid = total(payments.filter((e) => !e.personal));
		const completed = ended || !!line?.completed;
		const reserved = completed ? familyPaid : Math.max(planned, familyPaid);
		return { item: id, planned, paid, completed, reserved, remaining: reserved - familyPaid };
	});
}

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
	const reserved = fixedLines(b, month, today).reduce((s, l) => s + l.reserved, 0);
	const spendingMoney = income + extra + carriedIn - reserved;
	const spent = total(dailySpending(b, month));
	return {
		income,
		extra,
		reserved,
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

	return { todayLimit, leftToday: todayLimit - spentToday, weekLimit, leftWeek: weekLimit - spentWeek, leftMonth: left };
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

// bank balance minus the app's balance, ignoring the account's earlier open gap (a new check replaces it)
export const checkGap = (entries: Entry[], account: string, starting: number, actual: number) =>
	actual - balance(entries.filter((e) => !(e.unexplained && e.account === account)), account, starting);

// a new real entry first uses up its account's open gap of the same kind, so the balance is not lowered twice
export function explainGap<T extends Entry>(entries: T[], added: T): T[] {
	const gap = added.unexplained ? undefined : entries.find((e) => e.unexplained && e.account === added.account && e.kind === added.kind);
	if (!gap) return [added, ...entries];
	const rest = gap.amount - added.amount;
	return [added, ...(rest > 0 ? entries.map((e) => (e === gap ? { ...e, amount: rest } : e)) : entries.filter((e) => e !== gap))];
}

// a month with no plan of its own starts as a copy of the month before it
export function fillPlan(plan: PlanLine[], firstMonth: string, through: string) {
	const all = [...plan];
	for (let m = addMonths(firstMonth, 1); m <= through; m = addMonths(m, 1)) {
		if (all.some((p) => p.month === m)) continue;
		const prev = addMonths(m, -1);
		all.push(...all.filter((p) => p.month === prev).map((p) => ({ month: m, item: p.item, planned: p.planned })));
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
