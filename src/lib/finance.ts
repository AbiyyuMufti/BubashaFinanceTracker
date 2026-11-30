// Date and money text, plus the receipt parser. Money rules live in budget.ts.
type Account = "HSBC" | "BSI";
type Kind = "expense" | "income";

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const idr = (n: number) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n)).toLocaleString("id-ID");
export const niceDate = (s: string) => new Date(s + "T00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });

// ---- OCR text -> entry fields (plain regex, no AI) ----
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
// "1.250.000", "1,250,000.00" and "1.250.000,00" all -> 1250000
const toNumber = (s: string) => +s.replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "") || 0;

export function parseReceipt(text: string, today = iso(new Date())): { amount: number; date: string; desc: string; kind: Kind; account: Account | null } {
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
