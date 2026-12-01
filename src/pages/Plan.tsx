import { useState } from "react";
import { CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Bar, button, caps, card, field, label, Money, num, Pass, primary, Sheet, shortMonth, StatusDot, Stepper } from "../components/bits";
import { fixedLines, monthSummary } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Category, type Draft, type Store } from "../lib/store";

const head = `flex items-center gap-3 border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`;
const row = "flex w-full items-center gap-3 border-b border-border py-2.5 text-left last:border-0";

export default function Plan({ s, open, openCategories }: { s: Store; open: (d: Draft) => void; openCategories: () => void }) {
	const [month, setMonth] = useState(TODAY.slice(0, 7));
	const [query, setQuery] = useState("");
	const [sheet, setSheet] = useState<string | null>(null); // item id
	const [picker, setPicker] = useState<Category["type"] | null>(null);
	const [find, setFind] = useState("");
	const i = s.months.indexOf(month);
	const sum = monthSummary(s.book, month, TODAY);
	const planned = (id: string) => s.book.plan.find((p) => p.month === month && p.item === id)?.planned ?? 0;
	const inPlan = (id: string) => s.book.plan.some((p) => p.month === month && p.item === id);
	const all = fixedLines(s.book, month, TODAY).filter((l) => inPlan(l.item) || l.paid > 0);
	const lines = all.filter((l) => s.category(l.item)?.name.toLowerCase().includes(query.toLowerCase()));
	const received = (id: string) => s.entries.filter((e) => e.month === month && e.kind === "income" && e.item === id);
	const sources = s.categories.filter((c) => c.type === "income" && (inPlan(c.id) || received(c.id).length));
	const done = all.filter((l) => l.completed || (l.planned > 0 && l.paid >= l.planned)).length;
	const paid = all.reduce((t, l) => t + l.paid, 0);
	const open1 = sheet ? all.find((l) => l.item === sheet) : undefined;
	const openSource = sheet ? sources.find((c) => c.id === sheet) : undefined;
	const choices = picker ? s.categories.filter((c) => c.type === picker && !c.archived && !inPlan(c.id) && c.name.toLowerCase().includes(find.toLowerCase())) : [];

	return (
		<>
			<Pass
				title="Uang Harian"
				right={<Stepper what="Bulan" text={shortMonth(month).toUpperCase()} prev={i > 0 ? () => setMonth(s.months[i - 1]) : undefined} next={i < s.months.length - 1 ? () => setMonth(s.months[i + 1]) : undefined} />}
				value={idr(sum.spendingMoney)}
				negative={sum.spendingMoney < 0}
				note={
					<>
						Pemasukan {idr(sum.income + sum.extra)} − Budget Tetap {idr(sum.reserved)}
						{sum.carriedIn !== 0 && ` ${sum.carriedIn > 0 ? "+ Sisa Bulan Lalu" : "− Pinjam bulan lalu"} ${idr(Math.abs(sum.carriedIn))}`}
						{month > TODAY.slice(0, 7) && <span className="block">Sementara: sisa bulan ini masih bisa berubah.</span>}
					</>
				}
				segs={[["Lunas", `${done} / ${all.length}`], ["Terbayar", num(paid)], ["Sisa", num(all.reduce((t, l) => t + l.remaining, 0))]]}
			/>

			<section className={card}>
				<div className={head}><span className="w-9">Status</span><span className="flex-1">Pemasukan</span><span>Rp</span></div>
				{sources.map((c) => {
					const got = received(c.id);
					return (
						<button key={c.id} className={row} onClick={() => setSheet(c.id)}>
							{got.length ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-good text-white"><CheckIcon size={18} weight="bold" /></span> : <span className="size-9 shrink-0 rounded-full border-2 border-dashed border-input" />}
							<span className="min-w-0 flex-1">
								<span className="block font-semibold">{c.name}</span>
								<span className="block text-xs text-muted-foreground">{got.length ? `Diterima ${niceDate(got[0].date)}` : "Belum diterima"}</span>
							</span>
							<b>{num(got.length ? got.reduce((t, e) => t + e.amount, 0) : planned(c.id))}</b>
						</button>
					);
				})}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => { setFind(""); setPicker("income"); }}>+ Tambah Sumber Pemasukan</button>
			</section>

			<section className={card}>
				<label className="relative mt-3 block">
					<MagnifyingGlassIcon size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
					<input aria-label="Cari Budget Tetap" placeholder="Cari Budget Tetap" className={`${field} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
				</label>
				<div className={head}><span className="w-9">Status</span><span className="flex-1">Budget Tetap</span><span>Rp</span></div>
				{!lines.length && <p className="py-3 text-sm text-muted-foreground">Tidak ada yang cocok.</p>}
				{lines.map((l) => {
					const over = l.paid - l.planned;
					const partial = l.paid > 0 && !l.completed && l.paid < l.planned;
					return (
						<button key={l.item} className={row} onClick={() => setSheet(l.item)}>
							<StatusDot paid={l.paid} planned={l.planned} completed={l.completed} />
							<span className="min-w-0 flex-1">
								<span className="block font-semibold">{s.category(l.item)?.name}</span>
								{(partial || over > 0) && (
									<>
										<span className={`block text-xs ${over > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
											{num(l.paid)} dari {num(l.planned)}{over > 0 && ` · lebih ${num(over)}`}
										</span>
										<span className="mt-1.5 block max-w-48"><Bar part={l.paid / (l.planned || 1)} tone={over > 0 ? "red" : "amber"} /></span>
									</>
								)}
								{l.completed && l.paid < l.planned && <span className="block text-xs text-muted-foreground">Selesai · terbayar {num(l.paid)}</span>}
							</span>
							<b>{num(l.planned)}</b>
						</button>
					);
				})}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => { setFind(""); setPicker("fixed"); }}>+ Tambah Budget Tetap</button>
			</section>

			{open1 && (
				<Sheet title={s.category(open1.item)?.name ?? ""} onClose={() => setSheet(null)}>
					<div className={`${card} space-y-3 py-4`}>
						<div><label className={label} htmlFor="fx">Anggaran {shortMonth(month)}</label><Money id="fx" value={open1.planned} onChange={(n) => s.setLine(month, open1.item, { planned: n })} /></div>
						<div className="flex justify-between text-sm"><span>Terbayar</span><b>{idr(open1.paid)}</b></div>
						<Bar part={open1.paid / (open1.planned || 1)} tone={open1.paid > open1.planned ? "red" : open1.completed || open1.paid >= open1.planned ? "ink" : "amber"} />
						<div className="flex justify-between text-sm"><span>{open1.completed ? "Selesai" : "Anggaran Tersisa"}</span><b>{open1.completed ? "Lunas" : idr(open1.remaining)}</b></div>
					</div>
					<div className="grid grid-cols-2 gap-2">
						{month === TODAY.slice(0, 7) && <button className={button} onClick={() => s.setLine(month, open1.item, { completed: !open1.completed })}>{open1.completed ? "Buka lagi" : "Selesai"}</button>}
						{!open1.completed && <button className={primary} onClick={() => { setSheet(null); open(s.draft({ item: open1.item, amount: Math.max(0, open1.planned - open1.paid), month })); }}>Bayar</button>}
					</div>
					{open1.paid === 0 && <button className="w-full py-2 text-xs font-bold text-destructive" onClick={() => { s.setLine(month, open1.item, null); setSheet(null); }}>Keluarkan dari {shortMonth(month)}</button>}
				</Sheet>
			)}

			{openSource && (
				<Sheet title={openSource.name} onClose={() => setSheet(null)}>
					<div className={`${card} py-4`}><label className={label} htmlFor="src">Rencana {shortMonth(month)}</label><Money id="src" value={planned(openSource.id)} onChange={(n) => s.setLine(month, openSource.id, { planned: n })} /></div>
					{received(openSource.id).length ? (
						<p className="text-sm text-good">Diterima {idr(received(openSource.id).reduce((t, e) => t + e.amount, 0))}, {niceDate(received(openSource.id)[0].date)}</p>
					) : (
						<button className={`${primary} w-full`} onClick={() => { setSheet(null); open(s.draft({ kind: "income", item: openSource.id, amount: planned(openSource.id), month })); }}>Catat diterima</button>
					)}
				</Sheet>
			)}

			{picker && (
				<Sheet title={picker === "fixed" ? "Tambah Budget Tetap" : "Tambah Sumber Pemasukan"} onClose={() => setPicker(null)}>
					<input aria-label="Cari kategori" placeholder="Cari kategori" className={field} value={find} onChange={(e) => setFind(e.target.value)} autoFocus />
					<div className={card}>
						{!choices.length && <p className="py-3 text-sm text-muted-foreground">Semua sudah masuk rencana.</p>}
						{choices.map((c) => (
							<button key={c.id} className={row} onClick={() => { s.setLine(month, c.id, {}); setPicker(null); setSheet(c.id); }}>
								<span className="flex-1 font-semibold">{c.name}</span>
								<span className="text-xs text-muted-foreground">{c.group}</span>
							</button>
						))}
					</div>
					<button className={`${button} w-full`} onClick={openCategories}>Kategori baru…</button>
				</Sheet>
			)}
		</>
	);
}
