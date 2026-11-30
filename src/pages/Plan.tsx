import { useState } from "react";
import { button, card, field, Hero, Money, MonthSwitch, primary } from "../components/bits";
import { CategoryOptions } from "../components/EntryForm";
import { fixedLines, monthSummary } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Category, type Draft, type Store } from "../lib/store";

export default function Plan({ s, open, openCategories }: { s: Store; open: (d: Draft) => void; openCategories: () => void }) {
	const [month, setMonth] = useState(TODAY.slice(0, 7));
	const sum = monthSummary(s.book, month, TODAY);
	const inPlan = (id: string) => s.book.plan.some((p) => p.month === month && p.item === id);
	const lines = fixedLines(s.book, month, TODAY).filter((l) => inPlan(l.item) || l.paid > 0);
	const sources = s.categories.filter((c) => c.type === "income" && (inPlan(c.id) || s.entries.some((e) => e.month === month && e.item === c.id)));

	const adder = (type: Category["type"], text: string) => {
		const rest = s.categories.filter((c) => c.type === type && !c.archived && !inPlan(c.id));
		return (
			<select aria-label={text} className={field} value="" disabled={!rest.length} onChange={(e) => s.setLine(month, e.target.value, {})}>
				<option value="">{rest.length ? `+ ${text}` : "Semua sudah masuk rencana"}</option>
				<CategoryOptions list={rest} />
			</select>
		);
	};

	return (
		<>
			<MonthSwitch month={month} months={s.months} onChange={setMonth} />
			<Hero title="Uang Harian" value={idr(sum.spendingMoney)} negative={sum.spendingMoney < 0}>
				<div className="mt-2 text-xs text-(--hero-muted) tabular-nums">
					Pemasukan {idr(sum.income + sum.extra)} − Budget Tetap {idr(sum.reserved)}
					{sum.carriedIn !== 0 && ` ${sum.carriedIn > 0 ? "+ Sisa Bulan Lalu" : "− Pinjam bulan lalu"} ${idr(Math.abs(sum.carriedIn))}`}
				</div>
				{month > TODAY.slice(0, 7) && <div className="mt-1 text-xs text-(--hero-muted)">Sementara: sisa bulan ini masih bisa berubah.</div>}
			</Hero>

			<section className={`${card} space-y-3`}>
				<h2 className="font-semibold">Pemasukan</h2>
				{sources.map((c) => {
					const received = s.entries.filter((e) => e.month === month && e.kind === "income" && e.item === c.id);
					return (
						<div key={c.id} className="space-y-1">
							<div className="flex items-center gap-2">
								<label className="flex-1 text-sm font-medium" htmlFor={"in-" + c.id}>{c.name}</label>
								<Money id={"in-" + c.id} className="max-w-36 text-right" value={s.book.plan.find((p) => p.month === month && p.item === c.id)?.planned ?? 0} onChange={(planned) => s.setLine(month, c.id, { planned })} />
							</div>
							{received.length ? (
								<p className="text-xs text-emerald-700">Diterima {idr(received.reduce((t, e) => t + e.amount, 0))}, {niceDate(received[0].date)}</p>
							) : (
								<button className="text-xs font-semibold text-primary" onClick={() => open(s.draft({ kind: "income", item: c.id, amount: s.book.plan.find((p) => p.month === month && p.item === c.id)?.planned ?? 0, month }))}>
									Belum diterima. Catat sekarang
								</button>
							)}
						</div>
					);
				})}
				{adder("income", "Sumber pemasukan")}
			</section>

			<section className={`${card} space-y-4`}>
				<h2 className="font-semibold">Budget Tetap</h2>
				{lines.map((l) => {
					const name = s.category(l.item)?.name ?? l.item;
					return (
						<div key={l.item} className="space-y-2 border-b border-border/60 pb-3 last:border-0">
							<div className="flex items-center gap-2">
								<label className="flex-1 text-sm font-medium" htmlFor={"fx-" + l.item}>{name}</label>
								<Money id={"fx-" + l.item} className="max-w-36 text-right" value={l.planned} onChange={(planned) => s.setLine(month, l.item, { planned })} />
							</div>
							<p className={`text-xs tabular-nums ${l.completed ? "text-emerald-700" : "text-muted-foreground"}`}>
								{l.completed && "Selesai · "}Realisasi {idr(l.paid)}
								{!l.completed && ` · Anggaran Tersisa ${idr(l.remaining)}`}
								{l.paid > l.planned && ` · lebih ${idr(l.paid - l.planned)}`}
							</p>
							<div className="flex gap-2">
								{!l.completed && <button className={`${primary} flex-1`} onClick={() => open(s.draft({ item: l.item, amount: Math.max(0, l.planned - l.paid), month }))}>Bayar</button>}
								{month === TODAY.slice(0, 7) && <button className={`${button} flex-1`} onClick={() => s.setLine(month, l.item, { completed: !l.completed })}>{l.completed ? "Buka lagi" : "Selesai"}</button>}
								{l.paid === 0 && <button className={button} aria-label={`Keluarkan ${name} dari bulan ini`} onClick={() => s.setLine(month, l.item, null)}>✕</button>}
							</div>
						</div>
					);
				})}
				{adder("fixed", "Budget Tetap")}
			</section>

			<button className={`${button} w-full`} onClick={openCategories}>Atur Kategori</button>
		</>
	);
}
