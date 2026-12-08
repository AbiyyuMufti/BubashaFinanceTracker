// Texts shaped like tesseract's output of real bank screens (noise included); names and numbers are made up.
import { describe, expect, it } from "vitest";
import { parseReceipt, pickAccount } from "./finance";

const BSI_TRANSFER = `BB by BSI
Transaksi Berhasil
07 Dec 2026 « 14:38:15
Nominal Transfer Rp 97.501
Pelayanan Air Contoh
Nama Penerima Bank Syariah Indonesia
(BSI) « 5550001111
Nama Pemilik
. Rekening Contoh
Rekening SUraBer Bank Syariah Indonesia
(BSI) « ****x*1855
Catatan Tagihan Air Desember
Nominal Transfer Rp 97.501
Biaya Admin Rp O
Total Rp 97.501
Nomor Struk 033500000000
Terminal ERE 9975`;

const BSI_QRIS = `IB svonp
by BSI
Q Transaksi pembayaran QRIS
kamu berhasil
07 Des 2026 + 15:00:31
Nominal Transaksi Rp 133.200,00
NAMA PEMILIK
Rekening Sumber REKENING CONTOH
BSI . 1779221855
Nama Merchant Toko Pulsa App
. JAKARTA SELATAN,
Lokasi Merchant 12710, ID
MPAN 9360091430900123025
Nominal Transaksi Rp 133.200,00
Total Rp 133.200,00
RRN 000002870994`;

const HSBC = `14.27 4 ull 4G [66
Confirmation
Thank you
We've completed your request.
Confirmation number 121449X000000
From Personal Everyday Account
005-000000-844
To WARUNG CONTOH
8090000000
Bank name BANK CENTRAL ASIA (BCA)
Amount 20,000 IDR
Transaction charges 0 IDR
Date Today
Effective date Dec 07, 2026`;

const ACCOUNTS = [
	{ id: "harian", name: "BSI Harian (905)" },
	{ id: "tagihan", name: "BSI Tagihan (855)" },
	{ id: "other", name: "BSI Lain (1855)" },
	{ id: "hsbc", name: "HSBC (844)" },
];

describe("parseReceipt", () => {
	it("BYOND transfer: amount, date, note, paying account", () => {
		const r = parseReceipt(BSI_TRANSFER, "2026-01-01");
		expect(r).toMatchObject({ amount: 97_501, date: "2026-12-07", desc: "Tagihan Air Desember", kind: "expense", bank: "BSI", source: "1855" });
	});
	it("BYOND QRIS: merchant as note, the source number, not the merchant's", () => {
		const r = parseReceipt(BSI_QRIS, "2026-01-01");
		expect(r).toMatchObject({ amount: 133_200, date: "2026-12-07", desc: "Toko Pulsa App", bank: "BSI", source: "1779221855" });
	});
	it("HSBC: no bank name on screen, amount before IDR, US-style date", () => {
		const r = parseReceipt(HSBC, "2026-01-01");
		expect(r).toMatchObject({ amount: 20_000, date: "2026-12-07", desc: "WARUNG CONTOH", bank: "HSBC", source: "005000000844" });
	});
	it("recipient shown under the bank name line", () => {
		expect(parseReceipt("Pelayanan Air Contoh\nNama Penerima Bank Syariah Indonesia\nTotal Rp 5.000").desc).toBe("Pelayanan Air Contoh");
	});
	it("no date on screen means today", () => expect(parseReceipt("Total Rp 5.000", "2026-12-09").date).toBe("2026-12-09"));
	it("the receiving account number, for spotting a transfer to our own account", () => {
		expect(parseReceipt(BSI_TRANSFER).dest).toBe("5550001111");
		expect(parseReceipt(HSBC).dest).toBe("8090000000");
		expect(parseReceipt(BSI_QRIS).dest).toBe("");
	});
});

describe("pickAccount", () => {
	it("matches the longest account tail the source ends with", () => {
		expect(pickAccount({ bank: "BSI", source: "1779228855" }, ACCOUNTS)).toBe("tagihan");
		expect(pickAccount({ bank: "BSI", source: "1855" }, ACCOUNTS)).toBe("other");
		expect(pickAccount({ bank: "HSBC", source: "005000000844" }, ACCOUNTS)).toBe("hsbc");
	});
	it("without digits: the bank's only account, never a guess among several", () => {
		expect(pickAccount({ bank: "HSBC", source: "" }, ACCOUNTS)).toBe("hsbc");
		expect(pickAccount({ bank: "BSI", source: "" }, ACCOUNTS)).toBeUndefined();
		expect(pickAccount({ bank: null, source: "123" }, ACCOUNTS)).toBeUndefined();
	});
});
