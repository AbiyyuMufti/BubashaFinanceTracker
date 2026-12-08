import { useState } from "react";
import { CaretRightIcon, CheckIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { Bar, button, caps, card, field, label, num, Pass, primary, SavedMoney, Sheet, shortMonth, StatusDot, Stepper } from "../components/bits";
import { addMonths, fixedLines, fixedTotals, fundLines, isDone, monthSummary } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Category, type Draft, type Store } from "../lib/store";
import Funds from "./Funds";

const head = `flex items-center gap-3 border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`;
const row = "flex w-full items-center gap-3 border-b border-border py-2.5 text-left last:border-0";

export default function Plan({ s, open, openCategories }: { s: Store; open: (d: Draft) => void; openCategories: () => void }) {
	const [month, setMonth] = useState(TODAY.slice(0, 7));
	const [query, setQuery] = useState("");
	const [sheet, setSheet] = useState<string | null>(null); // item id
	const [picker, setPicker] = useState<Category["type"] | null>(null);
	const [find, setFind] = useState("");
	const [showFunds, setShowFunds] = useState(false);
	const i = s.months.indexOf(month);
	const sum = monthSummary(s.book, month, TODAY);
	// a future month names the month it carries from, since "bulan ini" would mean that same month
	const future = month > TODAY.slice(0, 7);
	const prev = new Date(addMonths(month, -1) + "-01T00:00").toLocaleDateString("id-ID", { month: "short" });
	const planned = (id: string) => s.book.plan.find((p) => p.month === month && p.item === id)?.planned ?? 0;
	const inPlan = (id: string) => s.book.plan.some((p) => p.month === month && p.item === id);
	const all = fixedLines(s.book, month, TODAY).filter((l) => inPlan(l.item) || l.paid > 0);
	const lines = all.filter((l) => s.category(l.item)?.name.toLowerCase().includes(query.toLowerCase()));
	const received = (id: string) => s.entries.filter((e) => e.month === month && e.kind === "income" && e.item === id);
	const sources = s.categories.filter((c) => c.type === "income" && (inPlan(c.id) || received(c.id).length));
	const done = all.filter(isDone).length;
	const hemat = fixedTotals(all);
const loose = all.filter((l) => !l.account && !l.completed && l.remaining > 0).length; // fixed items with no account holding their money
	const locked = (paid: number, completed: boolean) => paid > 0 || completed || month < TODAY.slice(0, 7);
	const open1 = sheet ? all.find((l) => l.item === sheet) : undefined;
	const openSource = sheet ? sources.find((c) => c.id === sheet) : undefined;
	const funds = fundLines(s.book, month);
	const advice = funds.reduce((t, l) => t + (l.due ? 0 : Math.max(0, l.advice - l.allocated)), 0);
	const dueNow = s.funds.filter((x) => funds.find((l) => l.fund === x.id)?.due);
	const savingsAccount = s.accounts.find((a) => a.savings)?.id ?? null;
	const choices = picker ? s.categories.filter((c) => c.type === picker && !c.archived && !inPlan(c.id) && c.name.toLowerCase().includes(find.toLowerCase())) : [];

	if (showFunds) return <Funds s={s} open={open} month={month} back={() => setShowFunds(false)} />;
	const line = (name: string, amount: string) => <span className="flex justify-between gap-3"><span>{name}</span><span className="tabular-nums">{amount}</span></span>;

	return (
		<>
			<Pass
				title="Uang Harian"
				right={<Stepper what="Bulan" text={shortMonth(month).toUpperCase()} prev={i > 0 ? () => setMonth(s.months[i - 1]) : undefined} next={i < s.months.length - 1 ? () => setMonth(s.months[i + 1]) : undefined} />}
				value={idr(sum.spendingMoney)}
				negative={sum.spendingMoney < 0}
				note={
					<span className="mt-1 block space-y-0.5">
						{line("Pemasukan", num(sum.income + sum.extra))}
						{line("Biaya Wajib", `− ${num(sum.reserved)}`)}
						{sum.gold > 0 && line("Beli emas", `− ${num(sum.gold)}`)}
						{sum.carriedIn !== 0 && line(sum.carriedIn > 0 ? `Sisa ${future ? prev : "bulan lalu"}` : `Pinjam ${future ? prev : "bulan lalu"}`, `${sum.carriedIn > 0 ? "+" : "−"} ${num(Math.abs(sum.carriedIn))}`)}
						{future && <span className="block pt-1">Perkiraan: sisa {prev} masih bisa berubah sampai akhir {prev}.</span>}
					</span>
				}
				segs={[["Lunas", `${done} / ${all.length}`], ["Hemat", num(hemat.free)], ["Lebih", num(hemat.over - hemat.covered), hemat.over > hemat.covered]]}
			/>

			{hemat.free > 0 && (
				<section className="fade-in flex items-center justify-between gap-2 rounded-[14px] bg-good-soft px-3.5 py-2.5 text-sm font-bold text-good">
					<span>Hemat {num(hemat.free)}</span>
					<span>Tabung atau pakai ↓</span>
				</section>
			)}
			{loose > 0 && (
				<section className="fade-in flex items-center justify-between gap-2 rounded-[14px] bg-amber-soft px-3.5 py-2.5 text-sm font-bold text-amber-ink">
					<span>Belum dialokasikan</span>
					<span>{loose} biaya</span>
				</section>
			)}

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

			<section className={`${card} pt-3`}>
				<label className="relative block">
					<MagnifyingGlassIcon size={16} className="absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground" />
					<input aria-label="Cari Biaya Wajib" placeholder="Cari Biaya Wajib" className={`${field} pl-9`} value={query} onChange={(e) => setQuery(e.target.value)} />
				</label>
				<div className={head}><span className="w-9">Status</span><span className="flex-1">Biaya Wajib</span><span>Rp</span></div>
				{!lines.length && <p className="py-3 text-sm text-muted-foreground">Tidak ada yang cocok.</p>}
				{lines.map((l) => {
					// money paid from savings or personal money is not counted against the plan
					const paid = l.reserved - l.remaining;
					const over = paid - l.planned;
					const partial = paid > 0 && !l.completed && paid < l.planned;
					return (
						<button key={l.item} className={row} onClick={() => setSheet(l.item)}>
							<StatusDot paid={paid} planned={l.planned} completed={l.completed} />
							<span className="min-w-0 flex-1">
								<span className="block font-semibold">{s.category(l.item)?.name}</span>
								{(partial || over > 0) && (
									<>
										<span className={`block text-xs ${over > 0 ? "font-semibold text-destructive" : "text-muted-foreground"}`}>
											{num(paid)} dari {num(l.planned)}{over > 0 && ` · lebih ${num(over)}`}
										</span>
										<span className="mt-1.5 block max-w-48"><Bar part={paid / (l.planned || 1)} tone={over > 0 ? "red" : "amber"} /></span>
									</>
								)}
								{!l.account && !l.completed && l.remaining > 0 && <span className="block text-xs font-semibold text-amber-ink">Belum dialokasikan</span>}
								{l.hemat > 0 && <span className="block text-xs font-semibold text-good">Hemat {num(l.hemat)} · belum dipakai</span>}
							{l.completed && l.hemat === 0 && l.paid < l.planned && <span className="block text-xs text-muted-foreground">Hemat {num(l.planned - l.paid)} sudah masuk Uang Harian</span>}
							</span>
							<b>{num(l.planned)}</b>
						</button>
					);
				})}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => { setFind(""); setPicker("fixed"); }}>+ Tambah Biaya Wajib</button>
			</section>

			{dueNow.length > 0 && (
				<section className={card}>
					<div className={`flex items-center gap-3 border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}><span className="flex-1">Jatuh tempo bulan ini</span><span>Rp</span></div>
					{dueNow.map((x) => {
						const paid = funds.find((l) => l.fund === x.id)?.bill ?? 0;
						return (
							<button key={x.id} className={row} onClick={() => open(s.draft({ kind: "expense", account: savingsAccount, fund: x.id, amount: x.target, month, note: x.name }))}>
								{paid ? <span className="grid size-9 shrink-0 place-items-center rounded-full bg-good text-white"><CheckIcon size={18} weight="bold" /></span> : <span className="size-9 shrink-0 rounded-full border-2 border-dashed border-input" />}
								<span className="min-w-0 flex-1">
									<span className="block font-semibold">{x.name}</span>
									<span className="block text-xs text-muted-foreground">{paid ? `Dibayar ${num(paid)} dari dana` : `Bayar dari dana · terkumpul ${num(s.fundWorth(x))}`}</span>
								</span>
								<b>{num(x.target)}</b>
							</button>
						);
					})}
				</section>
			)}

			<button className={`${card} block w-full py-3 text-left`} onClick={() => setShowFunds(true)}>
				<span className="flex items-center justify-between">
					<span className="font-semibold">Dana Tahunan{s.funds.length > 0 && <span className="font-normal text-muted-foreground"> · {s.funds.length} dana</span>}</span>
					<CaretRightIcon size={18} weight="bold" />
				</span>
				<span className="mt-1 flex items-baseline justify-between text-sm">
					{!s.funds.length ? <span className="text-xs text-muted-foreground">Tagihan tahunan, dialokasikan dari tabungan</span>
						: advice > 0 ? <><span className="text-muted-foreground">Saran alokasi</span><b className="text-lg font-extrabold">{num(advice)}</b></>
						: <span className="font-semibold text-good">Saran alokasi ✓ sudah semua</span>}
				</span>
			</button>

			{open1 && (
				<Sheet title={s.category(open1.item)?.name ?? ""} onClose={() => setSheet(null)}>
					<div className={`${card} space-y-3 py-4`}>
						<div>
								<label className={label} htmlFor="fx">Anggaran {shortMonth(month)}</label>
								<SavedMoney id="fx" value={open1.planned} disabled={locked(open1.paid, open1.completed)} onSave={(n) => s.setLine(month, open1.item, { planned: n })} />
								{locked(open1.paid, open1.completed) && <p className="mt-1 text-xs text-muted-foreground">Terkunci karena sudah ada pembayaran. Hapus pembayarannya dulu kalau mau mengubah.</p>}
							</div>
							{!open1.completed && open1.paid < open1.planned && <div>
								<label className={label} htmlFor="acc">Uangnya disimpan di rekening</label>
								<select id="acc" className={field} disabled={open1.completed} value={open1.account ?? ""} onChange={(e) => s.setLine(month, open1.item, { reserveIn: e.target.value || undefined })}>
									<option value="">Belum dialokasikan</option>
									{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name} · {s.name(a.owner)}</option>)}
								</select>
								{open1.account && !open1.completed && open1.remaining > 0 && (
									<button className="mt-1.5 text-xs font-bold underline" onClick={() => { setSheet(null); open(s.draft({ kind: "transfer", toAccount: open1.account, amount: open1.remaining, month, note: `Alokasi ${s.category(open1.item)?.name}` })); }}>Pindah Buku ke {s.account(open1.account)}</button>
								)}
							</div>}
							<div className="flex justify-between text-sm"><span>Terbayar</span><b>{idr(open1.paid)}</b></div>
						<Bar part={open1.paid / (open1.planned || 1)} tone={open1.paid > open1.planned ? "red" : open1.completed || open1.paid >= open1.planned ? "ink" : "amber"} />
						<div className="flex justify-between text-sm"><span>{open1.completed ? "Selesai" : "Anggaran Tersisa"}</span><b>{open1.completed ? "Lunas" : idr(open1.remaining)}</b></div>
					</div>
					{open1.hemat > 0 && (
						<div className="space-y-2 rounded-[14px] bg-good-soft p-3.5">
							<p className="text-sm font-bold text-good">Hemat {idr(open1.hemat)}. Mau diapakan?</p>
							<div className="grid grid-cols-2 gap-2">
								<button className={button} onClick={() => { setSheet(null); open(s.draft({ kind: "transfer", item: open1.item, amount: open1.hemat, month })); }}>Tabung</button>
								<button className={primary} onClick={() => s.setLine(month, open1.item, { surplusTo: "daily" })}>Ke Uang Harian</button>
							</div>
							<p className="text-xs text-muted-foreground">Selama belum dipilih, Hemat menutup item lain yang Lebih dan tidak mengubah limit harian.</p>
						</div>
					)}
					{open1.completed && open1.hemat === 0 && open1.planned > open1.paid && month === TODAY.slice(0, 7) && (
						<button className={`${button} w-full`} onClick={() => s.setLine(month, open1.item, { surplusTo: undefined })}>Batalkan: tahan lagi sebagai Hemat</button>
					)}
					<div className="grid grid-cols-2 gap-2">
							{open1.completed
								? <button className={button} onClick={() => s.setLine(month, open1.item, { completed: false })}>Buka lagi</button>
								: <button className={button} onClick={() => setSheet(null)}>Simpan</button>}
							{!open1.completed && <button className={primary} onClick={() => { setSheet(null); open(s.draft({ item: open1.item, amount: Math.max(0, open1.planned - open1.paid), month })); }}>Bayar</button>}
						</div>
						{!open1.completed && open1.paid > 0 && month === TODAY.slice(0, 7) && <button className={`${button} w-full`} onClick={() => s.setLine(month, open1.item, { completed: true })}>Tandai selesai</button>}
						{open1.paid === 0 && <button className="w-full py-2 text-xs font-bold text-destructive" onClick={() => { s.setLine(month, open1.item, null); setSheet(null); }}>Keluarkan dari {shortMonth(month)}</button>}
				</Sheet>
			)}

			{openSource && (
				<Sheet title={openSource.name} onClose={() => setSheet(null)}>
					<div className={`${card} py-4`}><label className={label} htmlFor="src">Rencana {shortMonth(month)}</label><SavedMoney id="src" value={planned(openSource.id)} disabled={received(openSource.id).length > 0 || month < TODAY.slice(0, 7)} onSave={(n) => s.setLine(month, openSource.id, { planned: n })} /></div>
					{received(openSource.id).length ? (
						<p className="text-sm text-good">Diterima {idr(received(openSource.id).reduce((t, e) => t + e.amount, 0))}, {niceDate(received(openSource.id)[0].date)}</p>
					) : (
						<button className={`${primary} w-full`} onClick={() => { setSheet(null); open(s.draft({ kind: "income", item: openSource.id, amount: planned(openSource.id), month })); }}>Catat diterima</button>
					)}
				</Sheet>
			)}

			{picker && (
				<Sheet title={picker === "fixed" ? "Tambah Biaya Wajib" : "Tambah Sumber Pemasukan"} onClose={() => setPicker(null)}>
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
