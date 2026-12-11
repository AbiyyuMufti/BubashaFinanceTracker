// The household's data. Read from Supabase once on opening (and on return to the app); every screen then
// calculates from that copy with src/lib/budget.ts. Every change is written to Supabase, then everything is read again.
// This is the one place that touches storage. Design and limits: docs/DATABASE.md part 3.
import { useCallback, useEffect, useState } from "react";
import { addMonths, balance, fillPlan, fixedLines, freeGrams, fundCash, fundCollected, fundGrams, gramWorth, heldLots, openGaps, planExpired, type Allocation, type Book, type Check, type Entry, type Fund, type GoldLot, type Item, type PlanLine, type PlanRow } from "./budget";
import { goldPrice, type GoldPrice } from "./gold";
import { iso } from "./finance";
import { demo, DEMO_PRICE, DEMO_TODAY } from "./demo";
import { sample } from "./sample";
import { supabase } from "./supabase";
import type { Tables, TablesUpdate } from "../types/database";

// the published preview page and the tests cannot reach Supabase: they show sample data and save nothing
// the demo site (VITE_DEMO) shows an invented household after three months, in src/lib/demo.ts
export const DEMO = !!import.meta.env.VITE_DEMO && import.meta.env.MODE !== "test";
const SAMPLE = DEMO || !!import.meta.env.VITE_PROTOTYPE_PAGE || import.meta.env.MODE === "test";
// fixed for the session; App reloads the page when the phone comes back on a new day
export const TODAY = DEMO ? DEMO_TODAY : SAMPLE ? "2026-12-10" : iso(new Date());
export const PEOPLE = ["Suami", "Istri"] as const; // roles; the names shown come from the database (Baba and Bubu)
export type Person = (typeof PEOPLE)[number];
const ROLE: Record<string, Person> = { husband: "Suami", wife: "Istri" };
const WHO = "bubasha-who"; // the person picked last on the sign-in screen

export type Category = Item & { name: string; group: string; archived?: boolean };
export type Account = { id: string; name: string; starting: number; owner: Person; savings?: boolean };
export type Record_ = Entry & { id: string; note: string; who: Person };
export type Draft = Record_ & { isNew?: boolean };
export type Scenario = { id: string; name: string; rows: PlanRow[]; daily?: number };
export type State = {
	firstMonth: string;
	categories: Category[];
	accounts: Account[];
	plan: PlanLine[];
	entries: Record_[];
	checks: Record<string, Check>; // the newest balance check per account
	who: Person;
	names: Record<Person, string>;
	scenarios: Scenario[];
	members?: Record<Person, string>; // member ids, to say who recorded an entry
	funds: Fund[];
	gold: GoldLot[];
	allocations: Allocation[];
	goldAccounts: Account[]; // where gold is held (one per spouse, maybe physical gold); kept out of the money account lists
};

function lastWho(): Person {
	try {
		return localStorage.getItem(WHO) === "Istri" ? "Istri" : "Suami";
	} catch {
		return "Suami"; // storage blocked
	}
}

const EMPTY: State = { firstMonth: TODAY.slice(0, 7), categories: [], accounts: [], plan: [], entries: [], checks: {}, who: lastWho(), names: { Suami: "Baba", Istri: "Bubu" }, scenarios: [], funds: [], gold: [], allocations: [], goldAccounts: [] };

// PostgREST returns at most 1.000 rows per request
async function allEntries() {
	const rows: Tables<"entries">[] = [];
	for (let from = 0; ; from += 1000) {
		const { data, error } = await supabase.from("entries").select("*").order("date", { ascending: false }).order("created_at", { ascending: false }).order("id").range(from, from + 999);
		if (error) throw error;
		rows.push(...data);
		if (data.length < 1000) return rows;
	}
}

async function fetchAll(): Promise<State> {
	const ok = <T,>(r: { data: T | null; error: unknown }) => {
		if (r.error) throw r.error;
		return r.data as T;
	};
	const [user, household, members, allAccounts, items, plan, checks, scenarios, entries, funds, gold, allocations] = await Promise.all([
		supabase.auth.getSession().then((r) => r.data.session?.user.id),
		supabase.from("households").select("first_month").single().then(ok),
		supabase.from("members").select("id, role, display_name, user_id").then(ok),
		supabase.from("accounts").select("*").eq("archived", false).order("name").then(ok),
		supabase.from("items").select("*").order("sort_order").then(ok),
		supabase.from("plan_lines").select("*").then(ok),
		supabase.from("balance_checks").select("account_id, date, actual_balance, created_at").order("created_at").then(ok),
		supabase.from("scenarios").select("*").then(ok),
		allEntries(),
		supabase.from("funds").select("*").eq("archived", false).order("created_at").then(ok),
		supabase.from("gold_lots").select("*").order("bought_on").then(ok),
		supabase.from("fund_allocations").select("*").order("date").then(ok),
	]);
	const accounts = allAccounts.filter((a) => !a.is_gold);
	const role = (memberId: string) => ROLE[members.find((m) => m.id === memberId)?.role ?? ""] ?? "Suami";
	const me = members.find((m) => m.user_id === user);
	return {
		firstMonth: household.first_month,
		who: me ? ROLE[me.role] : lastWho(),
		names: Object.fromEntries(members.map((m) => [ROLE[m.role], m.display_name])) as Record<Person, string>,
		members: Object.fromEntries(members.map((m) => [ROLE[m.role], m.id])) as Record<Person, string>,
		categories: items.map((i) => ({ id: i.id, name: i.name, group: i.group_name, type: i.type as Item["type"], archived: i.archived || undefined })),
		accounts: accounts.map((a) => ({ id: a.id, name: a.name, starting: a.starting_balance, owner: role(a.owner_id), savings: a.is_savings || undefined })),
		plan: plan.map((p) => ({ month: p.month, item: p.item_id, planned: p.planned, completed: !!p.completed_at || undefined, surplusTo: p.released ? "daily" : undefined, reserveIn: p.reserve_account_id ?? undefined })),
		// sorted oldest first, so the newest check per account wins
		goldAccounts: allAccounts.filter((a) => a.is_gold).map((a) => ({ id: a.id, name: a.name, starting: 0, owner: role(a.owner_id), savings: true })),
		funds: funds.map((x) => ({ id: x.id, name: x.name, target: x.target, due: x.due_date ?? undefined, monthly: x.monthly ?? undefined, starting: x.starting })),
		gold: gold.map((l) => ({ id: l.id, date: l.bought_on, grams: Number(l.grams), cost: l.cost, account: l.account_id, entry: l.buy_entry_id ?? undefined, soldOn: l.sold_on ?? undefined, soldFor: l.sold_for ?? undefined })),
		allocations: allocations.map((a) => ({ id: a.id, fund: a.fund_id, date: a.date, amount: a.amount, grams: Number(a.grams) || undefined, note: a.note })),
		checks: Object.fromEntries(checks.map((c) => [c.account_id, { account: c.account_id, actual: c.actual_balance, date: c.date, at: c.created_at }])),
		scenarios: scenarios.map((x) => ({ id: x.id, name: x.name, rows: x.rows as PlanRow[], daily: x.daily ?? undefined })),
		entries: entries.map((e) => ({
			id: e.id, date: e.date, month: e.budget_month, kind: e.kind as Entry["kind"], amount: e.amount, account: e.account_id, toAccount: e.to_account_id ?? undefined,
			item: e.item_id ?? undefined, fund: e.fund_id ?? undefined, addToDaily: e.add_to_daily || undefined, personal: e.personal || undefined, beforeCheck: e.before_check || undefined, recorded: e.created_at, note: e.note, who: role(e.member_id),
		})),
	};
}

// only the fields being changed, in database names
const planColumns = (c: Partial<PlanLine>): TablesUpdate<"plan_lines"> => ({
	...("planned" in c && { planned: c.planned }),
	...("completed" in c && { completed_at: c.completed ? new Date().toISOString() : null }),
	...("surplusTo" in c && { released: c.surplusTo === "daily" }),
	...("reserveIn" in c && { reserve_account_id: c.reserveIn ?? null }),
});
const fullLine = (p: PlanLine) => ({ month: p.month, item_id: p.item, planned: p.planned, ...planColumns({ completed: p.completed, surplusTo: p.surplusTo, reserveIn: p.reserveIn }) });

export function useStore() {
	const [state, setState] = useState<State>(DEMO ? demo : SAMPLE ? sample : EMPTY);
	const [ready, setReady] = useState(SAMPLE);
	const [error, setError] = useState("");
	const [price, setPrice] = useState<GoldPrice | null>(DEMO ? DEMO_PRICE : SAMPLE ? { buy: 1_600_000, sell: 1_480_000, date: TODAY } : null);
	useEffect(() => {
		if (!SAMPLE && ready && state.gold.length) void goldPrice().then(setPrice);
	}, [ready, state.gold.length]);
	// local preview only (dev server, sample mode): funds and gold from a git-ignored file, to see real-sized data without saving it
	useEffect(() => {
		if (!SAMPLE || DEMO || !import.meta.env.DEV || import.meta.env.MODE === "test") return;
		void fetch("/preview-data.json")
			.then((r) => (r.ok ? r.json() : null))
			.then((d: { funds: Fund[]; gold: (GoldLot & { fund: string | null })[] } | null) => {
				if (!d) return;
				// gold marked for a fund in the file becomes grams given to it
				const allocations = d.gold.filter((l) => l.fund).map((l) => ({ fund: l.fund ?? "", date: l.date, amount: 0, grams: l.grams }));
				setState((x) => ({ ...x, funds: d.funds, gold: d.gold, allocations }));
				void goldPrice().then((p) => p && setPrice(p));
			})
			.catch(() => {}); // no preview file: keep the sample
	}, []);

	const load = useCallback(async () => {
		if (SAMPLE) return true;
		try {
			let next = await fetchAll();
			const month = TODAY.slice(0, 7);
			// a new month gets its own copy of last month's plan the first time it is opened (another phone may race: duplicates are ignored)
			const copy = month > next.firstMonth && !next.plan.some((p) => p.month === month) ? fillPlan(next.plan, next.firstMonth, month).filter((p) => p.month === month) : [];
			const expired = next.scenarios.filter((x) => planExpired(x.rows, TODAY)).map((x) => x.id);
			if (copy.length) await supabase.from("plan_lines").upsert(copy.map(fullLine), { ignoreDuplicates: true });
			if (expired.length) await supabase.from("scenarios").delete().in("id", expired);
			if (copy.length || expired.length) next = await fetchAll();
			setState(next);
			setReady(true);
			return true;
		} catch {
			setError("Data tidak bisa dimuat. Periksa internet lalu coba lagi.");
			return false;
		}
	}, []);

	// every change: write, then read everything again so all screens agree with the database
	const write = async (op: () => PromiseLike<{ error: unknown }>) => {
		if (SAMPLE) {
			setError("Ini halaman pratinjau: perubahan tidak disimpan.");
			return false;
		}
		setError("");
		const { error } = await op();
		if (error) {
			setError("Gagal menyimpan. Periksa internet lalu coba lagi.");
			return false;
		}
		return load();
	};

	// open balance gaps are worked out from the entries (budget.ts openGaps) and then count like entries everywhere
	const owner = (account: string | null) => state.accounts.find((a) => a.id === account)?.owner ?? state.who;
	const gaps: Record_[] = openGaps(state.entries, Object.fromEntries(state.accounts.map((a) => [a.id, a.starting])), Object.values(state.checks)).map((g) => ({ ...g, id: `gap-${g.account}`, note: "Selisih saldo", who: owner(g.account) }));
	const entries = [...gaps, ...state.entries];
	const nextMonth = addMonths(TODAY.slice(0, 7), 1);
	const savings = state.accounts.filter((a) => a.savings).map((a) => a.id);
	const book: Book = { firstMonth: state.firstMonth, items: state.categories, plan: fillPlan(state.plan, state.firstMonth, nextMonth), entries, funds: state.funds, savings, gold: state.goldAccounts.map((a) => a.id), lots: state.gold, allocations: state.allocations, goldPrice: price?.sell };
	const firstShown = [state.firstMonth, ...state.entries.map((e) => e.month)].sort()[0];
	const months: string[] = [];
	for (let m = firstShown; m <= nextMonth; m = addMonths(m, 1)) months.push(m);
	const memberOf = (p: Person) => state.members?.[p];
	const entryRow = (e: Record_) => ({
		date: e.date, budget_month: e.month, kind: e.kind, amount: e.amount, account_id: e.account, to_account_id: e.kind === "transfer" ? (e.toAccount ?? null) : null,
		item_id: e.item ?? null, fund_id: e.fund ?? null, add_to_daily: !!e.addToDaily, personal: !!e.personal, before_check: !!e.beforeCheck, note: e.note, member_id: memberOf(e.who),
	});
	const fallback = state.categories.find((c) => c.name === "Lain-lain")?.id;
	const goldValue = (lots: GoldLot[] = heldLots(state.gold)) => lots.reduce((t, l) => t + (price ? Math.round(l.grams * price.sell) : l.cost), 0);
	const cashOf = (f: Fund) => fundCash(book, f);
	// the Biaya Wajib line that saving goes through (renamed from "Tabungan" on 2026-12-08)
	const nabung = state.categories.find((c) => c.type === "fixed" && (c.name === "Nabung" || c.name === "Tabungan"))?.id;

	return {
		...state,
		entries,
		ready,
		error,
		clearError: () => setError(""),
		load,
		// on sign-out nothing of the household stays in memory
		clear: () => {
			setState({ ...EMPTY, who: lastWho() });
			setReady(SAMPLE);
		},
		rememberWho: (p: Person) => {
			try {
				localStorage.setItem(WHO, p);
			} catch {
				// storage blocked: the sign-in screen just starts at Baba
			}
		},
		book,
		months,
		name: (p: Person) => state.names[p],
		// spending belongs to whoever owns the account it came out of
		owner: (e: Record_): Person => state.accounts.find((a) => a.id === e.account)?.owner ?? e.who,
		// money still set aside for fixed items in this account; the rest of the balance is free to spend
		reservedIn: (a: Account) => fixedLines(book, TODAY.slice(0, 7), TODAY).filter((l) => l.account === a.id).reduce((s, l) => s + l.remaining, 0),
		category: (id?: string) => state.categories.find((c) => c.id === id),
		account: (id: string | null | undefined) => state.accounts.find((a) => a.id === id)?.name ?? state.goldAccounts.find((a) => a.id === id)?.name ?? "Uang Pribadi",
		gaps,
		balanceOf: (a: Account) => balance(entries, a.id, a.starting),
		price,
		// gold still held, valued at today's sell-back price (at cost while no price is known)
		goldValue,
		fund: (id?: string) => state.funds.find((x) => x.id === id),
		// cash gathered in a fund, and the part of it now held as gold
		fundCash: cashOf,
		// savings not marked for any fund
		freeSavings: () => state.accounts.filter((x) => x.savings).reduce((t, x) => t + balance(entries, x.id, x.starting), 0) - state.funds.reduce((t, x) => t + cashOf(x), 0),
		// what a fund holds now: its cash plus its grams at today's price
		fundWorth: (f: Fund) => fundCollected(book, f),
		fundGrams: (f: Fund) => fundGrams(book, f),
		// gold given to no fund, and what one gram counts for in a fund
		freeGrams: () => freeGrams(book),
		gramWorth: () => gramWorth(book),
		saveFund: (x: Partial<Fund> & { id?: string }) => {
			const row = { ...(x.name !== undefined && { name: x.name }), ...(x.target !== undefined && { target: x.target }), ...("due" in x && { due_date: x.due ?? null }), ...("monthly" in x && { monthly: x.monthly ?? null }), ...(x.starting !== undefined && { starting: x.starting }) };
			return write(() => (x.id ? supabase.from("funds").update(row).eq("id", x.id) : supabase.from("funds").insert({ name: x.name ?? "", ...row })));
		},
		removeFund: (id: string) => write(() => supabase.from("funds").update({ archived: true }).eq("id", id)),
		// mark part of savings, or grams of gold, for a fund (negative: give it back); several at once after paying Nabung
		allocate: (rows: { fund: string; amount?: number; grams?: number }[]) =>
			write(() => supabase.from("fund_allocations").insert(rows.filter((r) => r.amount || r.grams).map((r) => ({ fund_id: r.fund, amount: r.amount ?? 0, grams: r.grams ?? 0, date: TODAY })))),
		nabung,
		// no account: gold owned before the app, recorded without moving money. With a fund, the grams are given to it
		buyGold: (g: { date: string; grams: number; cost: number; account?: string; fund?: string; gold: string }) =>
			// the function takes null for both; the generated types cannot say so
			write(() => supabase.rpc("buy_gold", { p_date: g.date, p_grams: g.grams, p_cost: g.cost, p_account: (g.account ?? null) as string, p_fund: (g.fund ?? null) as string, p_set_aside: false, p_gold: g.gold })),
		// a mistake: deleting the purchase transfer takes the lot with it; old gold has only the lot
		removeGold: (lot: GoldLot) => write(() => (lot.entry ? supabase.from("entries").delete().eq("id", lot.entry) : supabase.from("gold_lots").delete().eq("id", lot.id))),
		// from: the grams free gold cannot cover, taken from a fund, which keeps that share of the money as cash
		sellGold: (lot: string, date: string, amount: number, account: string, from?: { fund: string; grams: number }) =>
			write(() => supabase.rpc("sell_gold", { p_lot: lot, p_date: date, p_amount: amount, p_account: account, ...(from && { p_fund: from.fund, p_grams: from.grams }) })),

		// topUp: the part of a fund's bill the fund cannot cover, saved from spending money first: an extra Nabung transfer
		// into the savings account (Uang Harian drops by it) allocated to the fund
		saveEntry: ({ isNew, ...e }: Draft, topUp?: { from: string; amount: number }) =>
			write(async () => {
				const f = state.funds.find((x) => x.id === e.fund);
				if (topUp && f && e.account) {
					const t = await supabase.from("entries").insert(entryRow({ ...e, kind: "transfer", account: topUp.from, toAccount: e.account, amount: topUp.amount, item: nabung, fund: undefined, note: `Tambahan ${f.name}` }));
					if (t.error) return t;
					const a = await supabase.from("fund_allocations").insert({ fund_id: f.id, amount: topUp.amount, date: e.date, note: "Tambahan untuk tagihan" });
					if (a.error) return a;
				}
				const r = isNew ? await supabase.from("entries").insert(entryRow(e)) : await supabase.from("entries").update(entryRow(e)).eq("id", e.id);
				// shortcut: editing or deleting the bill later does not move the date back; fix it in the fund's sheet
				if (r.error || !isNew || e.kind !== "expense" || !f?.due) return r;
				return supabase.from("funds").update({ due_date: `${+f.due.slice(0, 4) + 1}${f.due.slice(4)}`, target: e.amount }).eq("id", f.id);
			}),
		removeEntry: (id: string) => write(() => supabase.from("entries").delete().eq("id", id)),
		// Sesuai / Sesuaikan: only the bank's balance is saved; the gap follows from it (openGaps)
		check: (a: Account, actual: number) => write(() => supabase.from("balance_checks").insert({ account_id: a.id, date: TODAY, actual_balance: actual })),
		// nobody remembers what it was: record it as Lain-lain on the check's day (a found surplus stays outside Uang Harian)
		settleGap: (id: string) => {
			const gap = gaps.find((e) => e.id === id);
			if (!gap) return Promise.resolve(false);
			return write(() => supabase.from("entries").insert(entryRow({ ...gap, item: gap.kind === "expense" ? fallback : undefined, note: "Selisih saldo (lain-lain)", who: state.who, unexplained: undefined, beforeCheck: true })));
		},
		// editing a month that is still a preview first gives it its own copy of the plan
		setLine: (month: string, item: string, change: Partial<PlanLine> | null) =>
			write(async () => {
				if (!state.plan.some((p) => p.month === month)) {
					const { error } = await supabase.from("plan_lines").upsert(book.plan.filter((p) => p.month === month).map(fullLine), { ignoreDuplicates: true });
					if (error) return { error };
				}
				const exists = book.plan.some((p) => p.month === month && p.item === item);
				if (!change) return supabase.from("plan_lines").delete().eq("month", month).eq("item_id", item);
				if (exists) return supabase.from("plan_lines").update(planColumns(change)).eq("month", month).eq("item_id", item);
				return supabase.from("plan_lines").insert(fullLine({ month, item, planned: 0, ...change }));
			}),
		// returns the saved scenario's id, or undefined when saving failed
		saveScenario: async (x: Omit<Scenario, "id"> & { id?: string }) => {
			let id = x.id;
			const row = { name: x.name, rows: x.rows, daily: x.daily ?? null };
			const saved = await write(async () => {
				if (id) return supabase.from("scenarios").update(row).eq("id", id);
				const r = await supabase.from("scenarios").insert(row).select("id").single();
				id = r.data?.id;
				return r;
			});
			return saved ? id : undefined;
		},
		removeScenario: (id: string) => write(() => supabase.from("scenarios").delete().eq("id", id)),
		saveCategory: (c: Partial<Category> & { id?: string }) => {
			const row = { ...(c.name !== undefined && { name: c.name }), ...(c.group !== undefined && { group_name: c.group }), ...(c.type && { type: c.type }), ...(c.archived !== undefined && { archived: c.archived }) };
			return write(() => (c.id ? supabase.from("items").update(row).eq("id", c.id) : supabase.from("items").insert({ name: c.name ?? "", group_name: c.group ?? "", type: c.type ?? "daily", sort_order: state.categories.length + 100 })));
		},
		// gold: a gold account (holds gold, not money), counted as savings, never with a starting balance
		saveAccount: (a: Partial<Account> & { id?: string; gold?: boolean }) => {
			const row = { ...(a.name !== undefined && { name: a.name }), ...(a.starting !== undefined && { starting_balance: a.starting }), ...(a.owner && { owner_id: memberOf(a.owner) }) };
			return write(() => (a.id ? supabase.from("accounts").update(row).eq("id", a.id) : supabase.from("accounts").insert({ name: a.name ?? "", starting_balance: a.gold ? 0 : (a.starting ?? 0), owner_id: memberOf(a.owner ?? state.who) ?? "", ...(a.gold && { is_gold: true, is_savings: true }) })));
		},
		saveName: (p: Person, name: string) => write(() => supabase.from("members").update({ display_name: name }).eq("id", memberOf(p) ?? "")),
		draft: (more: Partial<Draft> = {}): Draft => ({
			id: String(Date.now()), isNew: true, date: TODAY, month: TODAY.slice(0, 7), kind: "expense", amount: 0, account: state.accounts[0]?.id ?? null, note: "", who: state.who, ...more,
		}),
	};
}
export type Store = ReturnType<typeof useStore>;
