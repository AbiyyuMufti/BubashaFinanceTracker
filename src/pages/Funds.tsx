// Rencana › Dana Tahunan: each fund's advice and allocation for the month, its progress, and adding or changing a fund.
import { useState } from "react";
import { CaretLeftIcon, CheckIcon } from "@phosphor-icons/react";
import { Bar, button, caps, card, field, label, Money, num, primary, Sheet, shortMonth } from "../components/bits";
import { fundLines, heldLots, type Fund } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";
import { AllocateSheet } from "../components/Allocate";

const row = "flex w-full items-center gap-3 border-b border-border py-2.5 text-left last:border-0";

export default function Funds({ s, open, month, back }: { s: Store; open: (d: Draft) => void; month: string; back: () => void }) {
	const [sheet, setSheet] = useState<string | null>(null); // fund id, or "new"
	const [editing, setEditing] = useState<Fund | null>(null);
	const [allocating, setAllocating] = useState<Fund | null>(null);
	const lines = fundLines(s.book, month);
	const f = s.fund(sheet ?? undefined);
	const l = lines.find((x) => x.fund === sheet);
	const savingsAccount = s.accounts.find((a) => a.savings)?.id;

	return (
		<>
			<button className="flex items-center gap-1 px-1 text-sm font-bold text-muted-foreground" onClick={back}><CaretLeftIcon size={16} weight="bold" />Rencana</button>
			<section className={card}>
				<div className={`flex items-center gap-3 border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}><span className="flex-1">Dana Tahunan · alokasi {shortMonth(month)}</span><span>Rp</span></div>
				{!s.funds.length && <p className="py-3 text-sm text-muted-foreground">Belum ada dana. Tambahkan tagihan tahunan seperti pajak kendaraan atau kontrakan.</p>}
				{s.funds.map((x) => {
					const line = lines.find((y) => y.fund === x.id);
					const worth = s.fundWorth(x);
					return (
						<button key={x.id} className={row} onClick={() => setSheet(x.id)}>
							{line?.due ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-soft text-xs font-extrabold text-amber-ink">!</span>
								: line?.done ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-good text-white"><CheckIcon size={18} weight="bold" /></span>
								: <span className="size-9 shrink-0 rounded-full border-2 border-dashed border-input" />}
							<span className="min-w-0 flex-1">
								<span className="block font-semibold">{x.name}</span>
								<span className="block text-xs text-muted-foreground">
									{x.due ? `${num(worth)} dari ${num(x.target)} · bayar ${niceDate(x.due)}` : `${num(worth)} terkumpul · tanpa tanggal`}
								</span>
								{x.due && <span className="mt-1.5 block max-w-48"><Bar part={worth / (x.target || 1)} /></span>}
								{line?.due && <span className="block text-xs font-semibold text-amber-ink">Jatuh tempo bulan ini</span>}
							</span>
							<span className="text-right">
								<b className="block">{line?.due ? "—" : num(line?.allocated ?? 0)}</b>
								{!line?.due && (line?.advice ?? 0) > 0 && <span className="block text-xs text-muted-foreground">saran {num(line?.advice ?? 0)}</span>}
							</span>
						</button>
					);
				})}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => setSheet("new")}>+ Tambah Dana Tahunan</button>
			</section>
			<p className="px-2 text-center text-xs text-muted-foreground">Tabungan bebas {idr(s.freeSavings())}. Saran = yang masih kurang dibagi sisa bulan sampai jatuh tempo; dialokasikan dari tabungan, Uang Harian tidak berubah.</p>

			{sheet === "new" && <FundForm s={s} onDone={() => setSheet(null)} />}
			{f && l && (
				<Sheet title={f.name} onClose={() => setSheet(null)}>
					<div className={`${card} space-y-2 py-4`}>
						<div className="flex justify-between text-sm"><span>Terkumpul</span><b>{idr(s.fundWorth(f))}</b></div>
						{f.due && <Bar part={s.fundWorth(f) / (f.target || 1)} />}
						{f.due && <div className="flex justify-between text-sm"><span>Target · bayar {niceDate(f.due)}</span><b>{idr(f.target)}</b></div>}
						<div className="flex justify-between text-sm"><span>Alokasi {shortMonth(month)}</span><b>{l.due ? "Bulan bayar" : `${num(l.allocated)} / saran ${num(l.advice)}`}</b></div>
					</div>
					<div className="grid grid-cols-2 gap-2">
						<button className={button} onClick={() => { setSheet(null); setAllocating(f); }}>Alokasikan</button>
						<button className={primary} disabled={!savingsAccount} onClick={() => { setSheet(null); open(s.draft({ kind: "expense", account: savingsAccount ?? null, fund: f.id, amount: f.target, note: f.name })); }}>Bayar tagihan</button>
					</div>
					<button className="w-full py-2 text-xs font-bold text-muted-foreground underline" onClick={() => { setSheet(null); setEditing(f); }}>Ubah dana</button>
				</Sheet>
			)}
			{editing && <FundForm s={s} fund={editing} onDone={() => setEditing(null)} />}
			{allocating && <AllocateSheet s={s} fund={allocating} suggested={Math.max(0, (lines.find((x) => x.fund === allocating.id)?.advice ?? 0) - (lines.find((x) => x.fund === allocating.id)?.allocated ?? 0))} onDone={() => setAllocating(null)} />}
		</>
	);
}

// add a fund, or change one: kept apart from the fund's sheet so day-to-day it only offers Alokasikan and Bayar tagihan
function FundForm({ s, fund, onDone }: { s: Store; fund?: Fund; onDone: () => void }) {
	const [name, setName] = useState(fund?.name ?? "");
	const [dated, setDated] = useState(fund ? !!fund.due : true);
	const [target, setTarget] = useState(fund?.target ?? 0);
	const [due, setDue] = useState(fund?.due ?? "");
	const [monthly, setMonthly] = useState(fund?.monthly ?? 0);
	const [starting, setStarting] = useState(fund?.starting ?? 0);
	const [confirm, setConfirm] = useState(false);
	const ok = name.trim() !== "" && (dated ? target > 0 && due >= TODAY.slice(0, 7) : monthly > 0);
	const save = async () => {
		if (await s.saveFund({ id: fund?.id, name: name.trim(), target: dated ? target : 0, due: dated ? due : undefined, monthly: dated ? undefined : monthly, starting })) onDone();
	};
	const body = (
		<>
			<div className={`${card} space-y-3 py-4`}>
				<div><label className={label} htmlFor="fname">Nama dana</label><input id="fname" className={field} placeholder="mis. Pajak Kendaraan" value={name} onChange={(e) => setName(e.target.value)} /></div>
				<label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={dated} onChange={(e) => setDated(e.target.checked)} /> Ada tanggal bayar</label>
				{dated ? (
					<div className="grid grid-cols-2 gap-2">
						<div><label className={label} htmlFor="ftarget">Jumlah tagihan</label><Money id="ftarget" value={target} onChange={setTarget} /></div>
						<div><label className={label} htmlFor="fdue">Tanggal bayar</label><input id="fdue" type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} /></div>
					</div>
				) : (
					<div><label className={label} htmlFor="fmonthly">Saran per bulan</label><Money id="fmonthly" value={monthly} onChange={setMonthly} /></div>
				)}
				<div><label className={label} htmlFor="fstart">Sudah terkumpul sebelumnya (tunai)</label><Money id="fstart" value={starting} onChange={setStarting} /></div>
			</div>
			<button className={`${primary} w-full`} disabled={!ok} onClick={save}>{fund ? "Simpan perubahan" : "Simpan"}</button>
			{fund && confirm && <p className="rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber-ink">{leftover(s, fund)} Transaksinya tetap ada di Riwayat.</p>}
			{fund && (
				<button className="w-full py-2 text-xs font-bold text-destructive" onClick={async () => { if (!confirm) return setConfirm(true); if (await s.removeFund(fund.id)) onDone(); }}>
					{confirm ? "Ketuk lagi untuk menghapus dana" : "Hapus dana"}
				</button>
			)}
		</>
	);
	return <Sheet title={fund ? `Ubah ${fund.name}` : "Dana Tahunan baru"} onClose={onDone}>{body}</Sheet>;
}

// a deleted fund's money is not moved: it stays in savings and simply counts as free savings (and free gold) again
function leftover(s: Store, f: Fund) {
	const cash = s.fundCash(f);
	const g = heldLots(s.gold).filter((l) => l.fund === f.id).reduce((t, l) => t + l.grams, 0);
	if (cash <= 0 && !g) return "Dana ini kosong.";
	return `Isinya tidak hilang: ${cash > 0 ? `${idr(cash)} tetap di tabungan sebagai tabungan bebas` : ""}${cash > 0 && g ? ", " : ""}${g ? `emas ${g.toLocaleString("id-ID")} g jadi emas bebas` : ""}.`;
}
