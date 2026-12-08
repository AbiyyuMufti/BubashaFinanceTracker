// Sample data for tests and the published preview page, which cannot reach Supabase. Fictional amounts; never loaded into the real app.
import { balance, type Item } from "./budget";
import type { Account, Category, Record_, State } from "./store";

const DEC = "2026-12";
const cat = (id: string, name: string, group: string, type: Item["type"] = "daily"): Category => ({ id, name, group, type });

export function sample(): State {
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
		firstMonth: DEC, // nothing carried into December; November is only for looking back
		categories,
		accounts,
		plan: [...planned.map(([item, amount, completed]) => ({ month: DEC, item, planned: amount, completed, reserveIn: RESERVED[item] })), ...planned.map(([item, amount]) => ({ month: NOV, item, planned: amount }))],
		entries: [...entries, ...novEntries],
		checks: { tabungan: { account: "tabungan", actual: 5_300_000, date: "2026-12-02" }, bsi: { account: "bsi", actual: 290_000, date: "2026-12-07" }, hsbc: { account: "hsbc", actual: 3_670_000, date: "2026-12-08" } },
		who: "Suami",
		names: { Suami: "Baba", Istri: "Bubu" },
		scenarios: [],
		// Dana Tahunan: a tax due in March with part gathered, and Umroh without a date; one gold lot for the tax
		funds: [
			{ id: "pajak", name: "Pajak Kendaraan", target: 3_000_000, due: "2027-03-25", starting: 750_000 },
			{ id: "umroh", name: "Umroh", target: 0, monthly: 250_000, starting: 1_500_000 },
		],
		gold: [
			{ id: "g1", date: "2026-03-12", grams: 0.6, cost: 750_000, account: "emas" },
			{ id: "g2", date: "2026-10-01", grams: 2, cost: 2_650_000, account: "emas" },
		],
		goldAccounts: [{ id: "emas", name: "Emas Baba (BSI)", starting: 0, owner: "Suami", savings: true }],
		allocations: [{ fund: "pajak", date: "2026-03-12", amount: 0, grams: 0.6 }, { fund: "pajak", date: "2026-12-02", amount: 500_000 }],
	};
}
