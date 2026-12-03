// Prototype data: sample records kept in this browser only. This is the one place that touches storage.
// shortcut: replaced by Supabase queries in stage 2; the shapes mirror the tables in docs/REQUIREMENTS.md.
import { useEffect, useState } from "react";
import { addMonths, balance, checkGap, explainGap, fillPlan, fixedLines, planExpired, type Book, type Entry, type Item, type PlanLine, type PlanRow } from "./budget";

export const TODAY = "2026-12-10"; // fixed so the sample numbers stay meaningful
export const PEOPLE = ["Suami", "Istri"] as const; // roles; the names shown are set in Pengaturan (default Baba and Bubu)
export type Person = (typeof PEOPLE)[number];

export type Category = Item & { name: string; group: string; archived?: boolean };
export type Account = { id: string; name: string; starting: number; owner: Person; savings?: boolean };
export type Record_ = Entry & { id: string; note: string; who: Person };
export type Draft = Record_ & { isNew?: boolean };
type State = {
	categories: Category[];
	accounts: Account[];
	plan: PlanLine[];
	entries: Record_[];
	checks: Record<string, { actual: number; date: string }>;
	who: Person;
	names: Record<Person, string>;
	scenarios: { id: string; name: string; rows: PlanRow[]; daily?: number }[];
};

const DEC = "2026-12";
const cat = (id: string, name: string, group: string, type: Item["type"] = "daily"): Category => ({ id, name, group, type });

function sample(): State {
	const categories = [
		cat("gaji", "Gaji", "Pemasukan", "income"),
		cat("sampingan", "Sampingan", "Pemasukan", "income"),
		cat("bensin", "Bensin", "Pembayaran", "fixed"),
		cat("listrik", "Listrik", "Tagihan", "fixed"),
		cat("air", "Air", "Tagihan", "fixed"),
		cat("internet", "Paket Data", "Tagihan", "fixed"),
		cat("zakat", "Zakat", "Tagihan", "fixed"),
		cat("kontrakan", "Tabungan Kontrakan", "Tabungan", "fixed"),
		cat("pribadi-s", "Uang Pribadi Suami", "Personal", "fixed"),
		cat("pribadi-i", "Uang Pribadi Istri", "Personal", "fixed"),
		cat("makan", "Makan Harian", "Kebutuhan Harian"),
		cat("belanja", "Belanja", "Kebutuhan Harian"),
		cat("rumah", "Keperluan Rumah", "Kebutuhan Harian"),
		cat("jajan", "Jajan", "Pleasure"),
		cat("diluar", "Makan Diluar", "Pleasure"),
		cat("jalan", "Jalan-jalan", "Pleasure"),
		cat("lain", "Lain-lain", "Kebutuhan Harian"),
	];
	const planned: [string, number, boolean?][] = [
		["gaji", 9_000_000], ["sampingan", 1_000_000], ["bensin", 1_000_000], ["listrik", 300_000, true], ["air", 100_000, true], ["internet", 300_000, true],
		["zakat", 300_000], ["kontrakan", 3_000_000, true], ["pribadi-s", 500_000, true], ["pribadi-i", 500_000, true],
	];
	// where each fixed item's money is set aside
	const RESERVED: Record<string, string> = { bensin: "hsbc", listrik: "bsi", air: "bsi", internet: "bsi", zakat: "hsbc", kontrakan: "hsbc", "pribadi-s": "hsbc", "pribadi-i": "hsbc" };
	let n = 0;
	const e = (day: number, item: string | undefined, amount: number, account: string | null, note = "", more: Partial<Record_> = {}): Record_ => {
		const date = `${DEC}-${String(day).padStart(2, "0")}`;
		return { id: "s" + ++n, date, month: DEC, kind: "expense", amount, account, item, note, who: n % 2 ? "Istri" : "Suami", ...more };
	};
	const entries = [
		e(1, "gaji", 9_000_000, "hsbc", "Gaji Desember", { kind: "income", date: "2026-11-28" }),
		e(1, "kontrakan", 3_000_000, "hsbc", "Setor tabungan", { kind: "transfer", toAccount: "tabungan" }),
		e(1, "pribadi-s", 500_000, "hsbc"),
		e(1, "pribadi-i", 500_000, "hsbc"),
		e(2, "listrik", 300_000, "bsi", "Token listrik"),
		e(2, "bensin", 300_000, "hsbc", "Pertamax"),
		e(7, "bensin", 300_000, "hsbc", "Pertamax"),
		e(4, "internet", 250_000, "bsi", "Paket bulanan"),
		e(4, "air", 120_000, "bsi", "PDAM"),
		e(1, undefined, 1_000_000, "hsbc", "Tarik tunai", { kind: "transfer", toAccount: "tunai" }),
		e(1, "belanja", 350_000, "hsbc", "Belanja mingguan"),
		e(3, "makan", 85_000, "tunai", "Makan siang"),
		e(5, "jalan", 380_000, "hsbc", "Akhir pekan"),
		e(7, "diluar", 160_000, "bsi", "Makan malam"),
		e(8, "belanja", 110_000, "tunai", "Pasar"),
		e(9, "jajan", 65_000, "tunai", "Kue"),
		e(9, "rumah", 100_000, null, "Obat", { personal: true }),
		e(10, "makan", 30_000, "tunai", "Makan siang"),
		e(10, "jajan", 15_000, "hsbc", "Es kopi"),
		e(7, undefined, 50_000, "bsi", "Selisih saldo", { unexplained: true }),
	];
	// last month, so Ringkasan can look back; its money effect is taken out of the starting balances below
	const NOV = "2026-11";
	const prev = (day: number, item: string | undefined, amount: number, account: string | null, note = "", more: Partial<Record_> = {}): Record_ =>
		({ ...e(day, item, amount, account, note, more), date: `${NOV}-${String(day).padStart(2, "0")}`, month: NOV });
	const novEntries = [
		prev(1, "gaji", 9_000_000, "hsbc", "Gaji November", { kind: "income" }),
		prev(1, "sampingan", 1_000_000, "bsi", "Proyek", { kind: "income" }),
		prev(2, "kontrakan", 3_000_000, "hsbc", "Setor tabungan", { kind: "transfer", toAccount: "tabungan" }),
		prev(2, "pribadi-s", 500_000, "hsbc"), prev(2, "pribadi-i", 500_000, "hsbc"),
		prev(5, "bensin", 500_000, "hsbc"), prev(19, "bensin", 500_000, "hsbc"),
		prev(8, "listrik", 280_000, "bsi", "Token listrik"), prev(9, "air", 120_000, "bsi"),
		prev(9, "internet", 300_000, "bsi"), prev(10, "zakat", 300_000, "bsi"),
		prev(3, undefined, 1_000_000, "hsbc", "Tarik tunai", { kind: "transfer", toAccount: "tunai" }),
		prev(4, "belanja", 330_000, "hsbc", "Belanja mingguan"), prev(18, "belanja", 280_000, "hsbc", "Belanja mingguan"),
		prev(6, "makan", 260_000, "tunai"), prev(22, "makan", 260_000, "tunai"),
		prev(12, "rumah", 150_000, "tunai"), prev(14, "jajan", 140_000, "tunai"), prev(25, "jajan", 100_000, "tunai"),
		prev(15, "diluar", 310_000, "bsi"), prev(21, "jalan", 200_000, "hsbc"),
	];
	const accounts = ([
		{ id: "hsbc", name: "HSBC", starting: 1_000_000, owner: "Suami" },
		{ id: "bsi", name: "BSI", starting: 1_170_000, owner: "Istri" },
		{ id: "tabungan", name: "BSI Tabungan", starting: 2_300_000, owner: "Istri", savings: true },
		{ id: "tunai", name: "Tunai", starting: 0, owner: "Suami" },
	] as Account[]).map((a) => ({ ...a, starting: a.starting - balance(novEntries, a.id, 0) }));
	return {
		categories,
		accounts,
		plan: [...planned.map(([item, amount, completed]) => ({ month: DEC, item, planned: amount, completed, reserveIn: RESERVED[item] })), ...planned.map(([item, amount]) => ({ month: NOV, item, planned: amount }))],
		entries: [...entries, ...novEntries],
		checks: { tabungan: { actual: 5_300_000, date: "2026-12-02" }, bsi: { actual: 290_000, date: "2026-12-07" }, hsbc: { actual: 3_670_000, date: "2026-12-08" } },
		who: PEOPLE[0],
		names: { Suami: "Baba", Istri: "Bubu" },
		scenarios: [],
	};
}

const KEY = "bubasha-prototype-3";
function load(): State {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? "") as State;
		if (saved.categories && saved.entries) return { ...saved, scenarios: (saved.scenarios ?? []).filter((x) => !planExpired(x.rows, TODAY)) };
	} catch {
		// nothing saved yet, or storage is blocked
	}
	return sample();
}

export function useStore() {
	const [state, setState] = useState(load);
	useEffect(() => {
		try {
			localStorage.setItem(KEY, JSON.stringify(state));
		} catch {
			// the prototype still works without saving
		}
	}, [state]);

	const set = (change: Partial<State>) => setState((s) => ({ ...s, ...change }));
	const nextMonth = addMonths(TODAY.slice(0, 7), 1);
	const book: Book = { firstMonth: DEC, items: state.categories, plan: fillPlan(state.plan, DEC, nextMonth), entries: state.entries };

	return {
		...state,
		book,
		months: ["2026-11", DEC, nextMonth],
		set,
		name: (p: Person) => state.names[p],
	// spending belongs to whoever owns the account it came out of
	owner: (e: Record_): Person => state.accounts.find((a) => a.id === e.account)?.owner ?? e.who,
	// money still set aside for fixed items in this account; the rest of the balance is free to spend
	reservedIn: (a: Account) => fixedLines(book, TODAY.slice(0, 7), TODAY).filter((l) => l.account === a.id).reduce((s, l) => s + l.remaining, 0),
	category: (id?: string) => state.categories.find((c) => c.id === id),
		account: (id: string | null | undefined) => state.accounts.find((a) => a.id === id)?.name ?? "Uang Pribadi",
		saveEntry: ({ isNew, ...entry }: Draft) => set({ entries: isNew ? explainGap(state.entries, entry) : state.entries.map((x) => (x.id === entry.id ? entry : x)) }),
		gaps: state.entries.filter((e) => e.unexplained),
		balanceOf: (a: Account) => balance(state.entries, a.id, a.starting),
		// Sesuai: the bank shows what the app shows
		match: (a: Account) => set({ checks: { ...state.checks, [a.id]: { actual: balance(state.entries, a.id, a.starting), date: TODAY } } }),
		// Sesuaikan: the bank's balance wins; the difference waits as one open gap until entries explain it
		adjust: (a: Account, actual: number) => {
			const gap = checkGap(state.entries, a.id, a.starting, actual);
			const kept = state.entries.filter((e) => !(e.unexplained && e.account === a.id));
			const open: Record_[] = gap ? [{ id: "gap-" + Date.now(), date: TODAY, month: TODAY.slice(0, 7), kind: gap < 0 ? "expense" : "income", amount: Math.abs(gap), account: a.id, note: "Selisih saldo", who: state.who, unexplained: true }] : [];
			set({ entries: [...open, ...kept], checks: { ...state.checks, [a.id]: { actual, date: TODAY } } });
		},
		// nobody remembers what it was: keep it as Lain-lain (a found surplus stays outside Uang Harian)
		settleGap: (id: string) => set({ entries: state.entries.map((e) => (e.id === id ? { ...e, unexplained: false, item: e.kind === "expense" ? "lain" : undefined, note: "Selisih saldo (lain-lain)" } : e)) }),
		removeEntry: (id: string) => set({ entries: state.entries.filter((x) => x.id !== id) }),
		// editing a month gives it its own copy of the plan
		setLine: (month: string, item: string, change: Partial<PlanLine> | null) => {
			const others = book.plan.filter((p) => !(p.month === month && p.item === item));
			const line = book.plan.find((p) => p.month === month && p.item === item) ?? { month, item, planned: 0 };
			set({ plan: change ? [...others, { ...line, ...change }] : others });
		},
		draft: (more: Partial<Draft> = {}): Draft => ({
			id: String(Date.now()), isNew: true, date: TODAY, month: TODAY.slice(0, 7), kind: "expense", amount: 0, account: state.accounts[0]?.id ?? null, note: "", who: state.who, ...more,
		}),
		reset: () => setState(sample()),
	};
}
export type Store = ReturnType<typeof useStore>;
