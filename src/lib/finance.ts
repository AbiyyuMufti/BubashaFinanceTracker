// Date and money text, plus the receipt parser. Money rules live in budget.ts.
type Bank = "HSBC" | "BSI";
type Kind = "expense" | "income";

export const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const idr = (n: number) => (n < 0 ? "-" : "") + "Rp " + Math.abs(Math.round(n)).toLocaleString("id-ID");
export const niceDate = (s: string) => new Date(s + "T00:00").toLocaleDateString("id-ID", { weekday: "short", day: "numeric", month: "short" });

// ---- OCR text -> entry fields (plain regex, no AI) ----
// Written against BYOND by BSI (transfer and QRIS) and HSBC transfer screens; test texts in finance.test.ts.
const MONTHS: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, mei: 5, jun: 6, jul: 7, aug: 8, agu: 8, ags: 8, sep: 9, oct: 10, okt: 10, nov: 11, dec: 12, des: 12 };
// "1.250.000", "1,250,000.00" and "1.250.000,00" all -> 1250000
const toNumber = (s: string) => +s.replace(/[.,]\d{2}$/, "").replace(/[.,]/g, "") || 0;
const ymd = (y: string, m: number, d: string) => (m >= 1 && m <= 12 && +d >= 1 && +d <= 31 ? `${y}-${String(m).padStart(2, "0")}-${d.padStart(2, "0")}` : "");
const month = (s: string) => +s || MONTHS[s.slice(0, 3).toLowerCase()] || 0;

export type Receipt = { amount: number; date: string; desc: string; kind: Kind; bank: Bank | null; source: string; dest: string };

export function parseReceipt(text: string, today = iso(new Date())): Receipt {
	const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
	// "Rp 97.501", "Rp 133.200,00", "20,000 IDR"
	const money = (s: string) => [...s.matchAll(/(?:Rp|IDR)\.?\s*(\d[\d.,]*\d|\d)|(\d[\d.,]*\d)\s*IDR/gi)].map((m) => toNumber(m[1] ?? m[2]));
	const totalLine = lines.find((l) => /total|nominal|jumlah|amount/i.test(l) && money(l).some(Boolean));
	const all = money(text).length ? money(text) : [...text.matchAll(/\d{1,3}(?:[.,]\d{3})+/g)].map((m) => toNumber(m[0]));
	const amount = totalLine ? Math.max(...money(totalLine)) : Math.max(0, ...all);

	// "07 Des 2026", "17/11/2026" or HSBC's "Dec 07, 2026"
	const d1 = text.match(/\b(\d{1,2})[\s/-]([A-Za-z]{3,9}|\d{1,2})[\s/-](\d{4})\b/);
	const d2 = text.match(/\b([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})\b/);
	const date = (d1 && ymd(d1[3], month(d1[2]), d1[1])) || (d2 && ymd(d2[3], month(d2[1]), d2[2])) || today;

	// the note typed in the bank app, else who was paid; when OCR puts the bank's name on the label line, the name is the line above
	const after = (re: RegExp) => {
		const i = lines.findIndex((l) => re.test(l));
		if (i < 0) return "";
		const rest = lines[i].replace(re, "").replace(/^\s*:?\s*/, "");
		if (/^(bank\b|\(?bsi\)?$)/i.test(rest)) return lines[i - 1] ?? "";
		return rest || lines[i + 1] || "";
	};
	const desc = after(/^(?:catatan|keterangan|berita)\b/i) || after(/^(?:nama penerima|nama merchant|penerima|tujuan|merchant|beneficiary|to|ke)\b/i);

	// the paying account: the number on the lines after "Rekening Sumber" / "From"; masked digits (****8855) keep their tail
	const from = lines.findIndex((l) => /rekening|sumber|^from\b/i.test(l));
	const lastNumber = (l: string) => l.replace(/(\d)[\s-](?=\d)/g, "$1").match(/\d{3,}(?!.*\d)/)?.[0];
	const source = from < 0 ? "" : (lines.slice(from, from + 3).map(lastNumber).find(Boolean) ?? "");
	// the receiving account (transfers only; QRIS names a merchant): the number on the recipient line or the one after
	const to = lines.findIndex((l) => /^(?:nama penerima|rekening tujuan|penerima|tujuan|beneficiary|to)\b/i.test(l));
	const dest = to < 0 ? "" : (lines.slice(to, to + 2).map(lastNumber).find(Boolean) ?? "");

	return {
		amount,
		date,
		desc,
		kind: /diterima|received|uang masuk|incoming/i.test(text) ? "income" : "expense",
		bank: /hsbc|personal everyday account/i.test(text) ? "HSBC" : /\bbsi\b|syariah|byond/i.test(text) ? "BSI" : null,
		source,
		dest,
	};
}

// account names carry the last digits of their number, e.g. "BSI Tagihan (855)"; otherwise the bank's only account
export function pickAccount(r: Pick<Receipt, "bank" | "source">, accounts: { id: string; name: string }[]) {
	const tails = accounts.map((a) => ({ id: a.id, tail: a.name.match(/\((\d{3,})\)/)?.[1] ?? "" }));
	const byDigits = tails.filter((t) => t.tail && r.source.endsWith(t.tail)).sort((a, b) => b.tail.length - a.tail.length)[0];
	const ofBank = r.bank ? accounts.filter((a) => a.name.toUpperCase().includes(r.bank!)) : [];
	return byDigits?.id ?? (ofBank.length === 1 ? ofBank[0].id : undefined);
}
