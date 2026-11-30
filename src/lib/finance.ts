// Domain logic + prototype store. Terms are defined in CLAUDE.md (pay period, period budget, daily allowance, gap).
// shortcut: data lives in localStorage, replace useStore's useLS calls with Supabase queries when wiring the backend.
import { useEffect, useState } from "react";

export type Account = "HSBC" | "BSI";
export type Kind = "expense" | "income";
export type Entry = { id: number; date: string; desc: string; amount: number; kind: Kind; account: Account };
export type Tab = "today" | "history" | "balances" | "settings";

export const ACCOUNTS: Account[] = ["HSBC", "BSI"];
export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const idr = (n: number) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n)).toLocaleString("id-ID");
export const niceDate = (s: string) => new Date(s + "T00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
export const sumExpenses = (es: Entry[]) => es.reduce((s, e) => s + (e.kind === "expense" ? e.amount : 0), 0);

// ---- OCR text -> entry fields (plain regex, no AI) ----
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
// "1.250.000", "1,250,000.00" and "1.250.000,00" all -> 1250000
const toNumber = (s: string) => +s.replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "") || 0;

export function parseReceipt(text: string, today = iso(new Date())): Omit<Entry, "id" | "account"> & { account: Account | null } {
	const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
	const money = (s: string) => [...s.matchAll(/(?:Rp|IDR)\.?\s*([\d.,]*\d)/gi)].map((m) => toNumber(m[1]));
	const totalLine = lines.find((l) => /total|nominal|jumlah|amount/i.test(l) && money(l).length);
	const all = money(text).length ? money(text) : [...text.matchAll(/\d{1,3}(?:[.,]\d{3})+/g)].map((m) => toNumber(m[0]));
	const amount = totalLine ? Math.max(...money(totalLine)) : Math.max(0, ...all);

	let date = today;
	const d = text.match(/\b(\d{1,2})[\s/-]([A-Za-z]{3,9}|\d{1,2})[\s/-](\d{4})\b/);
	if (d) {
		const month = +d[2] || MONTHS[d[2].slice(0, 3).toLowerCase()];
		if (month >= 1 && month <= 12 && +d[1] <= 31) date = `${d[3]}-${String(month).padStart(2, "0")}-${d[1].padStart(2, "0")}`;
	}

	let desc = "";
	lines.some((l, i) => {
		const m = l.match(/^(?:nama penerima|penerima|tujuan|merchant|beneficiary|to|ke)\b\s*:?\s*(.*)$/i);
		if (m) desc = m[1] || lines[i + 1] || "";
		return !!m;
	});

	return {
		amount,
		date,
		desc,
		kind: /diterima|received|uang masuk|incoming/i.test(text) ? "income" : "expense",
		account: /hsbc/i.test(text) ? "HSBC" : /\bbsi\b|syariah/i.test(text) ? "BSI" : null,
	};
}

if (import.meta.env.DEV) {
	const p = parseReceipt("BSI Mobile\nTransfer Berhasil\n17 Nov 2026 10:22\nPenerima\nWARUNG BU SRI\nNominal Rp 1.250.000,00\nBiaya Admin Rp 2.500", "2026-01-01");
	console.assert(p.amount === 1250000 && p.date === "2026-11-17" && p.desc === "WARUNG BU SRI" && p.account === "BSI" && p.kind === "expense", "parseReceipt self-check failed", p);
	console.assert(toNumber("1,250,000.00") === 1250000 && toNumber("50.000") === 50000, "toNumber self-check failed");
}

// ---- store ----
function useLS<T>(key: string, init: T) {
	const [v, setV] = useState<T>(() => {
		try {
			return JSON.parse(localStorage.getItem(key) ?? "") as T;
		} catch {
			return init;
		}
	});
	useEffect(() => localStorage.setItem(key, JSON.stringify(v)), [key, v]);
	return [v, setV] as const;
}

export function useStore() {
	const [tab, setTab] = useLS<Tab>("tab", "today");
	const [payday, setPayday] = useLS("payday", 28);
	const [budget, setBudget] = useLS("budget", 5_000_000);
	const [entries, setEntries] = useLS<Entry[]>("entries", []);
	const [opening, setOpening] = useLS<Record<Account, number>>("opening", { HSBC: 0, BSI: 0 });
	const [actual, setActual] = useLS<Record<Account, number>>("actual", { HSBC: 0, BSI: 0 });
	const [draft, setDraft] = useState<Entry | null>(null);

	const now = new Date();
	const today = iso(now);
	// pay period: payday -> day before next payday
	const start = new Date(now.getFullYear(), now.getMonth() - (now.getDate() >= payday ? 0 : 1), payday);
	const next = new Date(start.getFullYear(), start.getMonth() + 1, payday);
	const daysLeft = Math.round((+next - +new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
	const periodEntries = entries.filter((e) => e.date >= iso(start));
	const spent = sumExpenses(periodEntries);
	const spentToday = sumExpenses(entries.filter((e) => e.date === today));
	const allowance = (budget - spent + spentToday) / daysLeft; // today's allowance, before today's spending
	const sorted = [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
	const lastAccount = sorted[0]?.account ?? "HSBC";

	return {
		tab, setTab, payday, setPayday, budget, setBudget, entries, opening, setOpening, actual, setActual, draft, setDraft,
		today, periodStart: iso(start), daysLeft, spent, spentToday, allowance, leftToday: allowance - spentToday, sorted,
		blank: (): Entry => ({ id: Date.now(), date: today, desc: "", amount: 0, kind: "expense", account: lastAccount }),
		addEntry: (e: Entry) => setEntries([e, ...entries]),
		removeEntry: (id: number) => setEntries(entries.filter((e) => e.id !== id)),
		// tracked balance: starting balance + everything entered for that account
		tracked: (a: Account) => opening[a] + entries.filter((e) => e.account === a).reduce((s, e) => s + (e.kind === "income" ? e.amount : -e.amount), 0),
	};
}
export type Store = ReturnType<typeof useStore>;
