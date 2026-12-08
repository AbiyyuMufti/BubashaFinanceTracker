// Marking savings for Dana Tahunan: no money moves, part of savings gets a fund's label (or gives it back).
import { useState } from "react";
import { fundLines, type Fund } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Store } from "../lib/store";
import { button, card, label, Money, num, primary, Sheet } from "./bits";

export function AllocateSheet({ s, fund, suggested, onDone }: { s: Store; fund: Fund; suggested: number; onDone: () => void }) {
	const [amount, setAmount] = useState(Math.max(0, Math.min(suggested, s.freeSavings())));
	const [back, setBack] = useState(false); // give money back to free savings
	const free = s.freeSavings();
	const cash = s.fundCash(fund);
	const tooMuch = back ? amount > cash : amount > free;
	return (
		<Sheet title={`Alokasikan ke ${fund.name}`} onClose={onDone}>
			<div className={`${card} space-y-3 py-4`}>
				<div className="flex justify-between text-sm"><span>Tabungan bebas</span><b>{idr(free)}</b></div>
				<div className="flex justify-between text-sm"><span>Sudah di dana ini (tunai)</span><b>{idr(cash)}</b></div>
				<div><label className={label} htmlFor="alloc">Jumlah</label><Money id="alloc" className="py-3 text-2xl font-bold" value={amount} onChange={setAmount} /></div>
				{suggested > 0 && !back && <p className="text-xs text-muted-foreground">Saran bulan ini {idr(suggested)}.</p>}
				<label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={back} onChange={(e) => setBack(e.target.checked)} /> Ambil kembali ke tabungan bebas</label>
			</div>
			{tooMuch && <p className="rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber-ink">{back ? "Lebih dari isi dana ini." : "Lebih dari tabungan bebas."}</p>}
			<p className="text-xs text-muted-foreground">Uangnya tetap di rekening tabungan; hanya ditandai untuk dana ini. Uang Harian tidak berubah.</p>
			<button className={`${primary} w-full`} disabled={!amount || tooMuch} onClick={async () => { if (await s.allocate([{ fund: fund.id, amount: back ? -amount : amount }])) onDone(); }}>{back ? "Ambil kembali" : "Alokasikan"}</button>
		</Sheet>
	);
}

// asked right after paying Nabung: what this month's saving is for
export function AfterNabung({ s, saved, onDone }: { s: Store; saved: number; onDone: () => void }) {
	const month = TODAY.slice(0, 7);
	const rows = fundLines(s.book, month).filter((l) => !l.due && l.advice > l.allocated).map((l) => ({ fund: l.fund, amount: l.advice - l.allocated }));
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
