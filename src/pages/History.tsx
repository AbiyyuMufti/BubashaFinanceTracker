import { useState } from "react";
import { FunnelIcon } from "@phosphor-icons/react";
import { AccountsCard, button, card, Chip, entryTitle, field, GapCard, label, num, Pass, primary, Sheet, shortMonth, signed, Stepper, Swipe } from "../components/bits";
import { CategoryOptions } from "../components/EntryForm";
import { dayResult, fixedLines, monthSummary } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Draft, type Record_, type Store } from "../lib/store";

const PAGE = 20;
const KINDS = [["all", "Semua"], ["fixed", "Biaya Wajib"], ["daily", "Uang Harian"], ["income", "Pemasukan"]] as const;
type Filter = { from: string; to: string; item: string; account: string };
const NONE: Filter = { from: "", to: "", item: "", account: "" };

export default function History({ s, open }: { s: Store; open: (d: Draft, hint?: string) => void }) {
	const [month, setMonth] = useState(TODAY.slice(0, 7));
	const [kind, setKind] = useState<(typeof KINDS)[number][0]>("all");
	const [filter, setFilter] = useState(NONE);
	const [filtering, setFiltering] = useState(false);
	const [shown, setShown] = useState(PAGE);
	const i = s.months.indexOf(month);
	const sum = monthSummary(s.book, month, TODAY);
	const fixedPaid = fixedLines(s.book, month, TODAY).reduce((t, l) => t + l.paid, 0);
	const active = Object.values(filter).filter(Boolean).length;
const received = s.entries.filter((e) => e.month === month && e.kind === "income" && !e.unexplained).reduce((t, e) => t + e.amount, 0);
const isFixed = (e: Record_) => s.category(e.item)?.type === "fixed";
const inKind = (e: Record_) => kind === "all" || (kind === "income" ? e.kind === "income" : kind === "fixed" ? e.kind !== "income" && isFixed(e) : e.kind === "expense" && !isFixed(e));

	const entries = s.entries
		.filter((e) => e.month === month && !e.unexplained && inKind(e))
		.filter((e) => (!filter.from || e.date >= filter.from) && (!filter.to || e.date <= filter.to) && (!filter.item || e.item === filter.item) && (!filter.account || e.account === filter.account || e.toAccount === filter.account))
		.sort((a, b) => b.date.localeCompare(a.date));
	// whole days only: a page never cuts a day in half
	const days: [string, Record_[]][] = [];
	let count = 0;
	for (const e of entries) {
		if (days.at(-1)?.[0] !== e.date) {
			if (count >= shown) break;
			days.push([e.date, []]);
		}
		days.at(-1)![1].push(e);
		count++;
	}
	const reset = () => setShown(PAGE);

	return (
		<>
			<Pass
				title={sum.left < 0 ? "Pinjam dari bulan depan" : "Sisa Uang Harian"}
				right={<Stepper what="Bulan" text={shortMonth(month).toUpperCase()} prev={i > 0 ? () => { setMonth(s.months[i - 1]); reset(); } : undefined} next={i < s.months.length - 1 && month < TODAY.slice(0, 7) ? () => { setMonth(s.months[i + 1]); reset(); } : undefined} />}
				value={idr(sum.left)}
				negative={sum.left < 0}
				note={`Uang Harian ${idr(sum.spendingMoney)} · terpakai ${idr(sum.spent)}`}
				segs={[["Terpakai", num(sum.spent)], ["Biaya Wajib", num(fixedPaid)], ["Masuk", num(received)]]}
			/>

			{month === TODAY.slice(0, 7) && <AccountsCard s={s} />}

			{month === TODAY.slice(0, 7) && s.gaps.map((g) => (
				<GapCard key={g.id} e={g} s={s} explain={() => open(s.draft({ kind: g.kind, amount: g.amount, account: g.account, date: g.date, month: g.month, beforeCheck: true }), `Selisih ${s.account(g.account)} ${idr(g.amount)}. Pilih kategorinya, dan mundurkan tanggalnya kalau ingat kapan. Kalau ternyata beberapa transaksi, ubah jumlahnya; sisanya tetap menunggu.`)} />
			))}

			<div className="flex items-center gap-1.5 overflow-x-auto">
				{KINDS.map(([k, name]) => <Chip key={k} on={kind === k} onClick={() => { setKind(k); reset(); }}>{name}</Chip>)}
				<Chip label="Filter" on={active > 0} onClick={() => setFiltering(true)}><FunnelIcon size={14} weight="bold" />{active > 0 && active}</Chip>
			</div>

			{!days.length && <p className={`${card} py-4 text-sm text-muted-foreground`}>Tidak ada transaksi{active || kind !== "all" ? " yang cocok dengan filter" : " bulan ini"}.</p>}
			{days.map(([date, list]) => {
				const d = new Date(date + "T00:00");
				const result = date.startsWith(month) && date <= TODAY && (kind === "all" || kind === "daily") && !active ? dayResult(s.book, date) : null;
				// the day's own spending money only, so it agrees with Sisa/Lebih (fixed items and personal money are left out)
				const out = list.filter((e) => e.kind === "expense" && !e.personal && s.category(e.item)?.type !== "fixed").reduce((t, e) => t + e.amount, 0);
				return (
					<section key={date} className="fade-in flex gap-3 rounded-[14px] bg-card px-3 py-2.5 shadow-[0_1px_2px_rgb(15_23_42/0.06)]">
						<div className="w-12 shrink-0 border-r border-border pr-2.5 text-center">
							<div className="text-[10px] font-extrabold tracking-[.06em] text-muted-foreground uppercase">{d.toLocaleDateString("id-ID", { weekday: "short" })}</div>
							<div className="text-[28px] leading-tight font-extrabold">{d.getDate()}</div>
							{!date.startsWith(month) && <div className="text-[10px] font-bold text-muted-foreground">{d.toLocaleDateString("id-ID", { month: "short" })}</div>}
						</div>
						<div className="min-w-0 flex-1">
							{list.map((e) => (
								<Swipe key={e.id} onEdit={() => open(e)}>
									<div className="flex w-full justify-between gap-2 py-1 text-[13px]">
										<span className="min-w-0 truncate">{entryTitle(e, s)}<span className="text-muted-foreground"> · {s.category(e.item)?.name ?? s.account(e.account)}</span></span>
										<b className={e.kind === "income" ? "text-good" : ""}>{signed(e)}</b>
									</div>
								</Swipe>
							))}
							{(result || out > 0) && (
								<div className="mt-1 flex justify-between border-t border-dashed border-border pt-1.5 text-xs font-bold text-muted-foreground">
									{result ? <span className={result.left < 0 ? "text-destructive" : ""}>{result.left < 0 ? `Lebih ${num(-result.left)}` : `Sisa ${num(result.left)}`}</span> : <span />}
									{out > 0 && <span>−{num(out)}</span>}
								</div>
							)}
						</div>
					</section>
				);
			})}
			{count < entries.length && <button className={`${button} w-full`} onClick={() => setShown(shown + PAGE)}>Muat lagi</button>}

			{filtering && (
				<Sheet title="Filter" onClose={() => setFiltering(false)}>
					<div className={`${card} space-y-3 py-4`}>
						<div className="grid grid-cols-2 gap-2">
							<div><label className={label} htmlFor="f-from">Dari</label><input id="f-from" type="date" className={field} value={filter.from} onChange={(e) => setFilter({ ...filter, from: e.target.value })} /></div>
							<div><label className={label} htmlFor="f-to">Sampai</label><input id="f-to" type="date" className={field} value={filter.to} onChange={(e) => setFilter({ ...filter, to: e.target.value })} /></div>
						</div>
						<div>
							<label className={label} htmlFor="f-item">Kategori</label>
							<select id="f-item" className={field} value={filter.item} onChange={(e) => setFilter({ ...filter, item: e.target.value })}>
								<option value="">Semua kategori</option>
								<CategoryOptions list={s.categories} />
							</select>
						</div>
						<div>
							<label className={label} htmlFor="f-acc">Rekening</label>
							<select id="f-acc" className={field} value={filter.account} onChange={(e) => setFilter({ ...filter, account: e.target.value })}>
								<option value="">Semua rekening</option>
								{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
							</select>
						</div>
					</div>
					<div className="grid grid-cols-2 gap-2">
						<button className={button} onClick={() => { setFilter(NONE); reset(); }}>Hapus filter</button>
						<button className={primary} onClick={() => { reset(); setFiltering(false); }}>Tampilkan</button>
					</div>
				</Sheet>
			)}
		</>
	);
}
