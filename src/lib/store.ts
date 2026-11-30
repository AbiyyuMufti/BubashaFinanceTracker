// Prototype data: sample records kept in this browser only. This is the one place that touches storage.
// shortcut: replaced by Supabase queries in stage 2; the shapes mirror the tables in docs/REQUIREMENTS.md.
import { useEffect, useState } from "react";
import { addMonths, fillPlan, type Book, type Entry, type Item, type PlanLine } from "./budget";

export const TODAY = "2026-12-10"; // fixed so the sample numbers stay meaningful
export const PEOPLE = ["Suami", "Istri"] as const;

export type Category = Item & { name: string; group: string; archived?: boolean };
export type Account = { id: string; name: string; starting: number };
export type Record_ = Entry & { id: string; note: string; who: string };
export type Draft = Record_ & { isNew?: boolean };
type State = {
	categories: Category[];
	accounts: Account[];
	plan: PlanLine[];
	entries: Record_[];
	checks: Record<string, { actual: number; date: string }>;
	who: string;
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
	];
	const planned: [string, number, boolean?][] = [
		["gaji", 9_000_000], ["sampingan", 1_000_000], ["bensin", 1_000_000], ["listrik", 300_000, true], ["air", 100_000], ["internet", 300_000],
		["zakat", 300_000], ["kontrakan", 3_000_000, true], ["pribadi-s", 500_000, true], ["pribadi-i", 500_000, true],
	];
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
	];
	return {
		categories,
		accounts: [
			{ id: "hsbc", name: "HSBC", starting: 1_000_000 },
			{ id: "bsi", name: "BSI", starting: 800_000 },
			{ id: "tabungan", name: "BSI Tabungan", starting: 2_300_000 },
			{ id: "tunai", name: "Tunai", starting: 0 },
		],
		plan: planned.map(([item, amount, completed]) => ({ month: DEC, item, planned: amount, completed })),
		entries,
		checks: { tabungan: { actual: 5_300_000, date: "2026-12-02" } },
		who: PEOPLE[0],
	};
}

const KEY = "bubasha-prototype-1";
function load(): State {
	try {
		const saved = JSON.parse(localStorage.getItem(KEY) ?? "") as State;
		if (saved.categories && saved.entries) return saved;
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
		months: [DEC, nextMonth],
		set,
		category: (id?: string) => state.categories.find((c) => c.id === id),
		account: (id: string | null | undefined) => state.accounts.find((a) => a.id === id)?.name ?? "Uang Pribadi",
		saveEntry: ({ isNew, ...entry }: Draft) => set({ entries: isNew ? [entry, ...state.entries] : state.entries.map((x) => (x.id === entry.id ? entry : x)) }),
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
