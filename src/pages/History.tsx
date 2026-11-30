import { useState } from "react";
import { card, EntryRow, Hero, MonthSwitch } from "../components/bits";
import { fixedLines, monthSummary } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

export default function History({ s, open }: { s: Store; open: (d: Draft) => void }) {
	const [month, setMonth] = useState(TODAY.slice(0, 7));
	const sum = monthSummary(s.book, month, TODAY);
	const fixedPaid = fixedLines(s.book, month, TODAY).reduce((t, l) => t + l.paid, 0);
	const entries = s.entries.filter((e) => e.month === month).sort((a, b) => b.date.localeCompare(a.date));
	const rows: [string, number][] = [
		["Pemasukan (termasuk yang belum diterima)", sum.income + sum.extra],
		[sum.carriedIn < 0 ? "Pinjaman bulan lalu" : "Sisa Bulan Lalu", sum.carriedIn],
		["Budget Tetap, Realisasi", fixedPaid],
		["Pengeluaran harian", sum.spent],
		["Bantuan Uang Pribadi", sum.personalHelp],
	];
	return (
		<>
			<MonthSwitch month={month} months={s.months} onChange={setMonth} />
			<Hero title="Terpakai bulan ini" value={idr(fixedPaid + sum.spent)} />
			<section className={`${card} space-y-2 text-sm tabular-nums`}>
				<h2 className="font-semibold">Ringkasan</h2>
				{rows.map(([k, v]) => (
					<div key={k} className="flex justify-between gap-3"><span>{k}</span><span>{idr(v)}</span></div>
				))}
				<div className={`flex justify-between gap-3 border-t border-border pt-2 font-bold ${sum.left < 0 ? "text-destructive" : ""}`}>
					<span>{sum.left < 0 ? "Pinjam dari Bulan Depan" : "Sisa Uang Harian Bulan Ini"}</span>
					<span>{idr(Math.abs(sum.left))}</span>
				</div>
			</section>
			<section className={card}>
				<h2 className="font-semibold">Transaksi</h2>
				{!entries.length && <p className="mt-2 text-sm text-muted-foreground">Belum ada transaksi bulan ini.</p>}
				{entries.map((e) => <EntryRow key={e.id} e={e} s={s} onOpen={() => open(e)} />)}
			</section>
		</>
	);
}
