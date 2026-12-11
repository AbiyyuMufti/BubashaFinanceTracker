// Demo data for the published demo site: an invented household after about three months of use (September to
// 10 December 2026). Every name and amount is made up and deliberately unlike the real household. Never loaded into the real app.
import { balance, type Item } from "./budget";
import type { Account, Category, Record_, State } from "./store";

const cat = (id: string, name: string, group: string, type: Item["type"] = "daily"): Category => ({ id, name, group, type });

// the same "random" household every time
function seeded(seed: number) {
	return () => {
		seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export const DEMO_TODAY = "2026-12-10";
export const DEMO_PRICE = { buy: 2_480_000, sell: 2_290_000, date: DEMO_TODAY };

export function demo(): State {
	const rnd = seeded(7);
	const between = (lo: number, hi: number, step = 1_000) => Math.round((lo + rnd() * (hi - lo)) / step) * step;

	const categories = [
		cat("gaji-s", "Gaji Suami", "Pemasukan", "income"),
		cat("gaji-i", "Gaji Istri", "Pemasukan", "income"),
		cat("sampingan", "Proyek Sampingan", "Pemasukan", "income"),
		cat("nabung", "Nabung", "Tabungan", "fixed"),
		cat("cicilan", "Cicilan Rumah", "Pembayaran", "fixed"),
		cat("sekolah", "Uang Sekolah", "Pembayaran", "fixed"),
		cat("asuransi", "Asuransi", "Pembayaran", "fixed"),
		cat("bensin", "Bensin", "Pembayaran", "fixed"),
		cat("listrik", "Listrik", "Tagihan", "fixed"),
		cat("air", "Air", "Tagihan", "fixed"),
		cat("internet", "Internet Rumah", "Tagihan", "fixed"),
		cat("zakat", "Zakat", "Tagihan", "fixed"),
		cat("arisan", "Arisan RT", "Sosial", "fixed"),
		cat("pribadi-s", "Uang Pribadi Suami", "Personal", "fixed"),
		cat("pribadi-i", "Uang Pribadi Istri", "Personal", "fixed"),
		cat("makan", "Makan Harian", "Kebutuhan Harian"),
		cat("belanja", "Belanja", "Kebutuhan Harian"),
		cat("rumah", "Keperluan Rumah", "Kebutuhan Harian"),
		cat("transport", "Transportasi", "Kebutuhan Harian"),
		cat("kesehatan", "Kesehatan", "Kebutuhan Harian"),
		cat("jajan", "Jajan", "Pleasure"),
		cat("diluar", "Makan Diluar", "Pleasure"),
		cat("hiburan", "Hiburan", "Pleasure"),
		cat("lain", "Lain-lain", "Kebutuhan Harian"),
	];

	// planned amount per month for every income source and fixed item; each month pays a little differently
	const PLAN: [string, number][] = [
		["gaji-s", 15_000_000], ["gaji-i", 7_500_000], ["sampingan", 1_500_000],
		["nabung", 5_000_000], ["cicilan", 4_500_000], ["sekolah", 1_800_000], ["asuransi", 750_000], ["bensin", 1_200_000],
		["listrik", 650_000], ["air", 180_000], ["internet", 450_000], ["zakat", 650_000], ["arisan", 200_000],
		["pribadi-s", 1_000_000], ["pribadi-i", 1_000_000],
	];
	// where each fixed item's money is set aside
	const RESERVED: Record<string, string> = { nabung: "bca", cicilan: "bca", sekolah: "bca", asuransi: "bca", bensin: "bca", zakat: "bca", "pribadi-s": "bca", listrik: "mandiri", air: "mandiri", internet: "mandiri", arisan: "mandiri", "pribadi-i": "mandiri" };
	const MONTHS = ["2026-09", "2026-10", "2026-11", "2026-12"];
	const plan = MONTHS.flatMap((month) => PLAN.map(([item, planned]) => ({ month, item, planned, reserveIn: RESERVED[item] })));

	let n = 0;
	const entries: Record_[] = [];
	const add = (date: string, item: string | undefined, amount: number, account: string | null, note = "", more: Partial<Record_> = {}) => {
		if (date > DEMO_TODAY) return; // nothing is booked in the future
		const who = account === "bca" ? "Suami" : account === "mandiri" || account === "mandiri-tab" ? "Istri" : rnd() < 0.5 ? "Suami" : "Istri";
		entries.push({ id: "d" + ++n, date, month: date.slice(0, 7), kind: "expense", amount, account, item, note, who, ...more });
	};

	for (const month of MONTHS) {
		const d = (day: number) => `${month}-${String(day).padStart(2, "0")}`;
		const last = month === "2026-12" ? 10 : new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();

		// income and Biaya Wajib
		add(d(1), "gaji-s", 15_000_000, "bca", "Gaji", { kind: "income" });
		add(d(1), "gaji-i", 7_500_000, "mandiri", "Gaji", { kind: "income" });
		if (month !== "2026-12") add(d(12), "sampingan", month === "2026-10" ? 2_100_000 : 1_500_000, "bca", "Proyek desain", { kind: "income" });
		add(d(2), "nabung", 5_000_000, "bca", "Setor tabungan", { kind: "transfer", toAccount: "mandiri-tab" });
		add(d(2), undefined, 2_000_000, "bca", "Tarik tunai", { kind: "transfer", toAccount: "tunai" });
		add(d(3), "pribadi-s", 1_000_000, "bca");
		add(d(3), "pribadi-i", 1_000_000, "mandiri");
		add(d(5), "cicilan", 4_500_000, "bca", "Cicilan KPR");
		add(d(5), "sekolah", 1_800_000, "bca", "SPP");
		add(d(6), "internet", 450_000, "mandiri", "Tagihan internet");
		add(d(7), "listrik", month === "2026-10" ? 780_000 : month === "2026-09" ? 610_000 : 640_000, "mandiri", "Token listrik");
		add(d(8), "asuransi", 750_000, "bca", "Premi");
		add(d(9), "air", between(160_000, 200_000, 5_000), "mandiri", "PDAM");
		add(d(10), "arisan", 200_000, "mandiri", "Arisan RT");
		add(d(6), "bensin", between(280_000, 360_000, 10_000), "bca", "Pertamax");
		if (+month.slice(5) < 12) {
			add(d(18), "bensin", between(300_000, 380_000, 10_000), "bca", "Pertamax");
			add(d(23), "bensin", between(280_000, 340_000, 10_000), "bca", "Pertamax");
			add(d(15), "zakat", month === "2026-11" ? 600_000 : 650_000, "bca", "Zakat bulanan");
		}

		// daily life
		for (let day = 1; day <= last; day++) {
			const date = d(day);
			const dow = new Date(date + "T00:00").getDay();
			const weekend = dow === 0 || dow === 6;
			if (day !== 5 || rnd() < 0.5) add(date, "makan", between(25_000, 65_000, 5_000), rnd() < 0.6 ? "tunai" : "mandiri", ["Makan siang", "Sarapan", "Makan malam", "Warteg", "Nasi padang"][Math.floor(rnd() * 5)]);
			if (dow === 6 || (day % 9 === 4)) add(date, "belanja", between(220_000, 520_000, 5_000), "mandiri", dow === 6 ? "Belanja mingguan" : "Pasar");
			if (!weekend && rnd() < 0.45) add(date, "transport", between(15_000, 55_000, 5_000), "tunai", rnd() < 0.5 ? "Ojek online" : "Parkir");
			if (rnd() < 0.38) add(date, "jajan", between(12_000, 48_000, 1_000), "tunai", ["Es kopi", "Kue", "Gorengan", "Boba"][Math.floor(rnd() * 4)]);
			if (weekend && rnd() < 0.55) add(date, "diluar", between(120_000, 340_000, 5_000), "mandiri", "Makan keluarga");
		}
		add(d(11), "rumah", between(120_000, 300_000, 5_000), "mandiri", "Perabot kecil");
		add(d(20), "rumah", between(90_000, 220_000, 5_000), "tunai", "Galon dan gas");
		add(d(14), "kesehatan", between(150_000, 380_000, 5_000), "mandiri", "Dokter dan obat");
		add(d(16), "hiburan", between(150_000, 420_000, 5_000), "mandiri", "Nonton dan main");
		if (month === "2026-10") add(d(26), "hiburan", 640_000, "mandiri", "Wisata akhir pekan");
	}

	// a bill paid from a fund in October
	add("2026-10-10", undefined, 2_400_000, "mandiri", "Premi tahunan mobil", { fund: "asuransi" });
	// one entry paid from personal money
	add("2026-12-06", "kesehatan", 120_000, null, "Vitamin", { personal: true });

	entries.sort((a, b) => a.date.localeCompare(b.date) || +a.id.slice(1) - +b.id.slice(1));

	const accounts: Account[] = [
		{ id: "bca", name: "BCA", starting: 20_000_000, owner: "Suami" },
		{ id: "mandiri", name: "Mandiri", starting: 12_000_000, owner: "Istri" },
		{ id: "mandiri-tab", name: "Mandiri Tabungan", starting: 42_000_000, owner: "Istri", savings: true },
		{ id: "tunai", name: "Tunai", starting: 1_500_000, owner: "Suami" },
	];
	// balance checks: the bank balance matches on one account, and is a little off on another (shows as a gap)
	const upto = (id: string, date: string) => balance(entries.filter((e) => e.date <= date), id, accounts.find((a) => a.id === id)?.starting ?? 0);
	const checks = {
		bca: { account: "bca", actual: upto("bca", "2026-12-08"), date: "2026-12-08" },
		"mandiri-tab": { account: "mandiri-tab", actual: upto("mandiri-tab", "2026-12-02"), date: "2026-12-02" },
		mandiri: { account: "mandiri", actual: upto("mandiri", "2026-12-09") - 75_000, date: "2026-12-09" },
	};

	return {
		firstMonth: "2026-09",
		categories,
		accounts,
		plan,
		entries,
		checks,
		who: "Suami",
		names: { Suami: "Suami", Istri: "Istri" },
		scenarios: [],
		// Dana Tahunan: a school fee and a vehicle tax with a date, a holiday fund without one, and an insurance bill paid in October
		funds: [
			{ id: "sekolah", name: "Biaya Masuk Sekolah", target: 12_000_000, due: "2027-07-15", starting: 2_500_000 },
			{ id: "pajak", name: "Pajak Kendaraan", target: 4_800_000, due: "2027-03-25", starting: 1_000_000 },
			{ id: "liburan", name: "Liburan Keluarga", target: 0, monthly: 750_000, starting: 2_000_000 },
			{ id: "asuransi", name: "Asuransi Mobil", target: 2_600_000, due: "2027-10-10", starting: 1_500_000 },
		],
		gold: [
			{ id: "g1", date: "2026-09-14", grams: 2, cost: 4_800_000, account: "emas-s" },
			{ id: "g2", date: "2026-10-20", grams: 1.5, cost: 3_645_000, account: "emas-s" },
			{ id: "g3", date: "2026-11-18", grams: 1, cost: 2_460_000, account: "emas-i" },
		],
		goldAccounts: [
			{ id: "emas-s", name: "Emas Suami", starting: 0, owner: "Suami", savings: true },
			{ id: "emas-i", name: "Emas Istri", starting: 0, owner: "Istri", savings: true },
		],
		allocations: [
			{ fund: "sekolah", date: "2026-09-14", amount: 0, grams: 2 },
			{ fund: "sekolah", date: "2026-10-20", amount: 0, grams: 1.5 },
			{ fund: "sekolah", date: "2026-09-03", amount: 1_000_000 },
			{ fund: "sekolah", date: "2026-10-03", amount: 1_000_000 },
			{ fund: "sekolah", date: "2026-11-03", amount: 1_000_000 },
			{ fund: "pajak", date: "2026-09-03", amount: 500_000 },
			{ fund: "pajak", date: "2026-10-03", amount: 500_000 },
			{ fund: "pajak", date: "2026-11-03", amount: 500_000 },
			{ fund: "pajak", date: "2026-12-03", amount: 500_000 },
			{ fund: "liburan", date: "2026-09-03", amount: 750_000 },
			{ fund: "liburan", date: "2026-10-03", amount: 750_000 },
			{ fund: "liburan", date: "2026-11-03", amount: 750_000 },
			{ fund: "asuransi", date: "2026-09-03", amount: 900_000 },
			{ fund: "asuransi", date: "2026-11-03", amount: 250_000 },
		],
	};
}
