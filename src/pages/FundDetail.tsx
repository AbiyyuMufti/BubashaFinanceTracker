// Aset › Tabungan › one Dana Tahunan: what it holds, its trend until the bill, the plan per month with a simulation,
// and its history. Rencana keeps the day-to-day actions; this page is for looking ahead and back.
import { useState } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { Deadline, Where } from "../components/FundCard";
import { caps, card, field, label, num, primary } from "../components/bits";
import { fundHistory, fundLines, fundPlan, fundTrend, type Fund } from "../lib/budget";
import { niceDate } from "../lib/finance";
import { TODAY, type Store } from "../lib/store";

const mon = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("id-ID", { month: "short" });
const KIND = { alokasi: ["Alokasi", "+", "bg-good-soft text-good"], emas: ["Emas", "E", "bg-[#FEF9C3] text-[#854D0E]"], tagihan: ["Bayar tagihan", "−", "bg-destructive-soft text-destructive"] } as const;

export default function FundDetail({ s, fund, back }: { s: Store; fund: Fund; back: () => void }) {
	const month = TODAY.slice(0, 7);
	const line = fundLines(s.book, month).find((l) => l.fund === fund.id);
	const plan0 = fundPlan(s.book, fund, month);
	const [sim, setSim] = useState(plan0[0]?.amount ?? 0);
	const [all, setAll] = useState(false);
	const plan = fundPlan(s.book, fund, month, sim);
	const history = fundHistory(s.book, fund);
	const worth = s.fundWorth(fund);
	const extra = sim - (line?.kept ?? 0);
	return (
		<>
			<button className="flex items-center gap-1 px-1 text-sm font-bold text-muted-foreground" onClick={back}><CaretLeftIcon size={16} weight="bold" />Aset</button>
			<section className={`${card} py-3`}>
				<div className="flex items-center justify-between gap-2"><b className="text-lg">{fund.name}</b><Deadline fund={fund} month={month} /></div>
				<div className="mt-1 text-2xl font-extrabold">{num(worth)} {fund.due && <span className="text-sm font-medium text-muted-foreground">dari {num(fund.target)}</span>}</div>
				<Where s={s} fund={fund} />
				{line && line.bill > 0 && (
					<p className="mt-2 rounded-xl bg-good-soft px-3 py-2 text-sm font-semibold text-good">Lunas {line.billDate && niceDate(line.billDate)} ✓ {num(line.bill)}{fund.due && <span className="block text-xs font-normal">Mulai menabung untuk tagihan {niceDate(fund.due)}.</span>}</p>
				)}
				{line?.due && (
					<p className={`mt-2 rounded-xl px-3 py-2 text-sm font-semibold ${line.kept >= line.advice ? "bg-good-soft text-good" : "bg-amber-soft text-amber-ink"}`}>
						Jatuh tempo bulan ini · {line.kept >= line.advice ? "cukup ✓" : `kurang ${num(line.advice - line.kept)}`}
						<span className="block text-xs font-normal">{line.kept >= line.advice ? "Catat pembayarannya di Rencana › Dana Tahunan." : "Alokasikan kekurangannya, atau saat bayar pilih sisanya dari Uang Harian atau Tabungan bebas."}</span>
					</p>
				)}
				{fund.due && <Trend s={s} fund={fund} month={month} plan={plan} />}
				{plan.length > 0 && (
					<>
						<table className="mt-2 w-full text-sm">
							<tbody>
								{plan.map((p, i) => (
									<tr key={p.month} className={`border-t border-border ${i === 0 ? "bg-amber-soft" : ""}`}>
										<td className="px-1 py-1.5">{mon(p.month)}{i === 0 ? " · bulan ini" : " · perlu"}</td>
										<td className="px-1 py-1.5 text-right font-extrabold">{i === 0 && line?.done && sim === line.kept ? <span className="text-good">✓ {num(p.amount)}</span> : num(p.amount)}</td>
									</tr>
								))}
								<tr className="border-t border-border text-[#3730A3]"><td className="px-1 py-1.5">{fund.due && niceDate(fund.due)} · bayar, lunas dari dana</td><td className="px-1 py-1.5 text-right font-extrabold">{num(fund.target)}</td></tr>
								{fund.due && <tr className="border-t border-border text-muted-foreground"><td colSpan={2} className="px-1 py-1.5 text-xs">Tidak perlu alokasi di bulan bayar. Setelah dibayar, mulai menabung lagi untuk {+fund.due.slice(0, 4) + 1}.</td></tr>}
							</tbody>
						</table>
						<div className="mt-2 rounded-xl bg-muted p-3">
							<label className={label} htmlFor="sim">Simulasi: kalau bulan ini aku alokasikan</label>
							<input id="sim" inputMode="numeric" className={field} value={sim.toLocaleString("id-ID")} onChange={(e) => setSim(Number(e.target.value.replace(/\D/g, "")) || 0)} />
							<p className="mt-1.5 text-xs text-muted-foreground">
								{plan.length < 2 ? "Bulan ini bulan terakhir sebelum bayar." : `Bulan berikutnya jadi ${num(plan[1].amount)} per bulan. Tidak ada yang tersimpan.`}
							</p>
							{extra > 0 && <button className={`${primary} mt-2 w-full`} disabled={extra > s.freeSavings()} onClick={() => void s.allocate([{ fund: fund.id, amount: extra }])}>Alokasikan {num(extra)} lagi</button>}
							{extra > s.freeSavings() && <p className="mt-1 text-xs text-amber-ink">Lebih dari tabungan bebas ({num(s.freeSavings())}).</p>}
						</div>
					</>
				)}
			</section>
			<section className={card}>
				<div className={`border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}>Riwayat</div>
				{!history.length && <p className="py-3 text-sm text-muted-foreground">Belum ada.</p>}
				{(all ? history : history.slice(0, 5)).map((h, i) => {
					const [name, sign, tone] = KIND[h.kind];
					return (
						<div key={i} className="flex items-center gap-3 border-b border-border py-2.5 last:border-0">
							<span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${tone}`}>{h.kind !== "tagihan" && h.amount < 0 ? "−" : sign}</span>
							<span className="min-w-0 flex-1"><b className="block text-sm">{h.amount < 0 && h.kind !== "tagihan" ? (h.kind === "emas" ? "Emas keluar" : "Ambil kembali") : name}{h.kind === "emas" && ` ${h.note}`}</b><span className="text-xs text-muted-foreground">{niceDate(h.date)}{h.kind !== "emas" && h.note && ` · ${h.note}`}{h.kind === "emas" && " · nilai hari ini"}</span></span>
							<b className={h.amount < 0 ? "text-destructive" : "text-good"}>{h.amount < 0 ? "−" : "+"}{num(Math.abs(h.amount))}</b>
						</div>
					);
				})}
				{history.length > 5 && !all && <button className="w-full py-3 text-center text-xs font-bold" onClick={() => setAll(true)}>Lihat semua ({history.length})</button>}
			</section>
		</>
	);
}

// solid: the fund at each month end so far (gold at today's price); dashed: the plan up to the target at the bill
function Trend({ s, fund, month, plan }: { s: Store; fund: Fund; month: string; plan: { month: string; amount: number }[] }) {
	const past = fundTrend(s.book, fund, month).slice(0, -1);
	const base = past.at(-1)?.total ?? fund.starting;
	const ahead = plan.map((p, i) => ({ month: p.month, total: base + plan.slice(0, i + 1).reduce((t, q) => t + q.amount, 0) }));
	const points = [...past, ...ahead];
	if (points.length < 2 || !fund.due) return null;
	const due = fund.due.slice(0, 7);
	const all = [...points, { month: due, total: fund.target }];
	const top = Math.max(fund.target, ...all.map((p) => p.total)) * 1.05;
	const x = (i: number) => 14 + (i / (all.length - 1)) * 292;
	const y = (v: number) => 118 - (v / top) * 104;
	const cut = past.length; // index where the plan starts
	return (
		<svg viewBox="0 0 320 140" className="mt-2 w-full" role="img" aria-label="Isi dana dan rencana sampai jatuh tempo">
			<line x1={14} y1={y(fund.target)} x2={306} y2={y(fund.target)} stroke="#3730A3" strokeDasharray="3 3" />
			<text x={16} y={y(fund.target) - 4} fontSize={9} fontWeight={700} fill="#3730A3">target {num(fund.target)}</text>
			{cut > 0 && <polyline fill="none" stroke="var(--primary)" strokeWidth={3} strokeLinejoin="round" points={all.slice(0, cut + 1).map((p, i) => `${x(i)},${y(p.total)}`).join(" ")} />}
			<polyline fill="none" stroke="var(--good)" strokeWidth={2.5} strokeDasharray="5 4" points={all.slice(Math.max(0, cut - 1)).map((p, i) => `${x(i + Math.max(0, cut - 1))},${y(p.total)}`).join(" ")} />
			{all.map((p, i) => (i === all.length - 1 || i === 0 || (i === cut && x(all.length - 1) - x(i) > 60) ? <g key={i}><circle cx={x(i)} cy={y(p.total)} r={3.5} fill={i < cut ? "var(--primary)" : "var(--good)"} /><text x={x(i)} y={134} fontSize={9} fill="#64748b" textAnchor={i === 0 ? "start" : i === all.length - 1 ? "end" : "middle"}>{i === all.length - 1 ? `${mon(due)} bayar` : mon(p.month)}</text></g> : null))}
		</svg>
	);
}
