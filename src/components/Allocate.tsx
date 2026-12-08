// Marking savings for Dana Tahunan: no money moves, part of savings gets a fund's label (or gives it back).
import { useState } from "react";
import { fundLines, type Fund } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Store } from "../lib/store";
import { button, card, field, label, Money, num, primary, Seg, Sheet } from "./bits";

const grams = (g: number) => `${g.toLocaleString("id-ID", { maximumFractionDigits: 4 })} g`;

export function AllocateSheet({ s, fund, suggested, onDone }: { s: Store; fund: Fund; suggested: number; onDone: () => void }) {
	const [amount, setAmount] = useState(Math.max(0, Math.min(suggested, s.freeSavings())));
	const [back, setBack] = useState(false); // give money (or gold) back to free savings (or free gold)
	const [kind, setKind] = useState<"tunai" | "emas">("tunai");
	const [g, setG] = useState(""); // grams as typed, comma or dot
	const gold = kind === "emas";
	const grm = Math.round(Number(g.replace(",", ".")) * 1e4) / 1e4 || 0;
	const free = gold ? s.freeGrams() : s.freeSavings();
	const has = gold ? s.fundGrams(fund) : s.fundCash(fund);
	const value = gold ? grm : amount;
	const tooMuch = back ? value > has : value > free;
	const show = (x: number) => (gold ? `${grams(x)} · ${idr(Math.round(x * s.gramWorth()))}` : idr(x));
	return (
		<Sheet title={`Alokasikan ke ${fund.name}`} onClose={onDone}>
			{(s.freeGrams() > 0 || s.fundGrams(fund) > 0) && <Seg value={kind} options={[["tunai", "Tunai"], ["emas", "Emas"]] as const} onChange={setKind} />}
			<div className={`${card} space-y-3 py-4`}>
				<div className="flex justify-between text-sm"><span>{gold ? "Emas bebas" : "Tabungan bebas"}</span><b>{show(free)}</b></div>
				<div className="flex justify-between text-sm"><span>Sudah di dana ini ({gold ? "emas" : "tunai"})</span><b>{show(has)}</b></div>
				{gold ? (
					<div>
						<label className={label} htmlFor="allocg">Berat (gram)</label>
						<input id="allocg" inputMode="decimal" className={`${field} py-3 text-2xl font-bold`} placeholder="mis. 2,5" value={g} onChange={(e) => setG(e.target.value)} />
						{grm > 0 && <p className="mt-1 text-xs text-muted-foreground">Senilai {idr(Math.round(grm * s.gramWorth()))} dengan {s.price ? "harga jual kembali hari ini" : "harga beli (harga hari ini belum ada)"}.</p>}
					</div>
				) : (
					<div><label className={label} htmlFor="alloc">Jumlah</label><Money id="alloc" className="py-3 text-2xl font-bold" value={amount} onChange={setAmount} /></div>
				)}
				{suggested > 0 && !back && <p className="text-xs text-muted-foreground">Saran bulan ini {idr(suggested)}.</p>}
				<label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={back} onChange={(e) => setBack(e.target.checked)} /> {gold ? "Ambil kembali ke emas bebas" : "Ambil kembali ke tabungan bebas"}</label>
			</div>
			{tooMuch && <p className="rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber-ink">{back ? "Lebih dari isi dana ini." : gold ? "Lebih dari emas bebas." : "Lebih dari tabungan bebas."}</p>}
			<p className="text-xs text-muted-foreground">{gold ? "Emasnya tidak dijual; hanya ditandai untuk dana ini." : "Uangnya tetap di rekening tabungan; hanya ditandai untuk dana ini."} Uang Harian tidak berubah.</p>
			<button className={`${primary} w-full`} disabled={!value || value < 0 || tooMuch} onClick={async () => { if (await s.allocate([gold ? { fund: fund.id, grams: back ? -grm : grm } : { fund: fund.id, amount: back ? -amount : amount }])) onDone(); }}>{back ? "Ambil kembali" : "Alokasikan"}</button>
		</Sheet>
	);
}

// asked right after paying Nabung: what this month's saving is for
export function AfterNabung({ s, saved, onDone }: { s: Store; saved: number; onDone: () => void }) {
	const month = TODAY.slice(0, 7);
	const rows = fundLines(s.book, month).filter((l) => !l.due && l.advice > l.kept).map((l) => ({ fund: l.fund, amount: l.advice - l.kept }));
	const total = rows.reduce((t, r) => t + r.amount, 0);
	const free = s.freeSavings();
	return (
		<Sheet title={`Nabung ${num(saved)} ✓`} onClose={onDone}>
			<p className="text-sm text-muted-foreground">Alokasikan ke Dana Tahunan? Uangnya tetap di tabungan, hanya ditandai.</p>
			<div className={card}>
				{rows.map((r) => (
					<div key={r.fund} className="flex justify-between border-b border-border py-2.5 text-sm last:border-0"><span className="font-semibold">{s.fund(r.fund)?.name}</span><span>saran <b>{num(r.amount)}</b></span></div>
				))}
			</div>
			{total > free && <p className="rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber-ink">Saran {idr(total)} lebih dari tabungan bebas {idr(free)}. Atur sendiri di Rencana › Dana Tahunan.</p>}
			<div className="grid grid-cols-2 gap-2">
				<button className={button} onClick={onDone}>Nanti saja</button>
				<button className={primary} disabled={total > free} onClick={async () => { if (await s.allocate(rows)) onDone(); }}>Alokasikan sesuai saran</button>
			</div>
		</Sheet>
	);
}
