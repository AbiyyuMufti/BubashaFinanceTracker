import { useState } from "react";
import { ArrowDownIcon, ArrowUpIcon, BellIcon, CameraIcon, CircleNotchIcon, PlusIcon, SparkleIcon } from "@phosphor-icons/react";
import type { Tab } from "../App";
import { AccountsCard, ago, Bar, button, caps, card, EntryRow, GapCard, label, Money, num, Pass, primary, Sheet, Stepper } from "../components/bits";
import { dayResult, limits, simulate } from "../lib/budget";
import { idr, iso, niceDate, parseReceipt, pickAccount } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

const READING = "Membaca gambar…";
const PAGE_BUILD = !!import.meta.env.VITE_PROTOTYPE_PAGE; // the online preview cannot run the scanner

function Simulation({ s, onClose, onRecord }: { s: Store; onClose: () => void; onRecord: (amount: number) => void }) {
	const [amount, setAmount] = useState(0);
	const { before, after } = simulate(s.book, TODAY, amount);
	const rows = [["Sisa Hari Ini", "leftToday"], ["Sisa Minggu Ini", "leftWeek"], ["Sisa Uang Harian Bulan Ini", "leftMonth"], ["Limit per hari mulai besok", "tomorrowLimit"]] as const;
	const spentToday = after.todayLimit - after.leftToday; // including the purchase being tried
	const verdict =
		after.leftMonth < 0 ? ["bg-destructive-soft text-destructive", `Akan Pinjam dari Bulan Depan ${idr(-after.leftMonth)}.`]
		: after.leftWeek < 0 ? ["bg-amber-soft text-amber-ink", "Lebih dari limit minggu ini, bulan ini masih aman."]
		: after.leftToday < 0 ? ["bg-amber-soft text-amber-ink", "Lebih dari limit hari ini, minggu dan bulan ini masih aman."]
		: ["bg-good-soft text-good", "Aman."];
	return (
		<div className="fade-in fixed inset-0 z-20 overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Simulasi">
			<div className="mx-auto max-w-md space-y-4 px-4 py-6">
				<h2 className="text-lg font-extrabold tracking-tight">Kalau saya beli…</h2>
				<div>
					<label className={label} htmlFor="sim">Harga (Rp)</label>
					<Money id="sim" className="py-3 text-3xl font-bold" value={amount} onChange={setAmount} />
				</div>
				<div className={`${card} py-4`}>
					<div className="flex items-baseline justify-between text-sm"><span className="font-semibold">Limit hari ini</span><b className="text-xl font-extrabold">{idr(after.todayLimit)}</b></div>
					<div className="mt-2"><Bar part={spentToday / (after.todayLimit || 1)} tone={after.leftToday < 0 ? "red" : "ink"} /></div>
					<div className="mt-1 flex justify-between text-xs text-muted-foreground">
						<span>Terpakai {num(spentToday)}</span>
						<span className={after.leftToday < 0 ? "font-bold text-destructive" : ""}>{after.leftToday < 0 ? `Lebih ${num(-after.leftToday)}` : `Sisa ${num(after.leftToday)}`}</span>
					</div>
				</div>
				{amount > 0 && <p className={`rounded-2xl px-4 py-3 text-sm font-semibold ${verdict[0]}`}>{verdict[1]}</p>}
				<div className={`${card} space-y-3 py-4 text-sm`}>
					{rows.map(([name, key]) => (
						<div key={key} className="flex items-baseline justify-between gap-3">
							<span>{name}</span>
							<span className="text-right">
								{amount > 0 && <s className="mr-2 text-muted-foreground">{idr(before[key])}</s>}
								<b className={after[key] < 0 ? "text-destructive" : ""}>{idr(after[key])}</b>
							</span>
						</div>
					))}
				</div>
				<div className="grid grid-cols-2 gap-2">
					<button className={button} onClick={onClose}>Tutup</button>
					<button className={primary} disabled={!amount} onClick={() => onRecord(amount)}>Catat transaksi</button>
				</div>
				<p className="text-center text-xs text-muted-foreground">Simulasi tidak menyimpan apa pun.</p>
			</div>
		</div>
	);
}

const shift = (date: string, n: number) => {
	const d = new Date(date + "T00:00");
	d.setDate(d.getDate() + n);
	return iso(d);
};
const weekday = (date: string) => new Date(date + "T00:00").toLocaleDateString("id-ID", { weekday: "short" });
const short = (date: string) => `${+date.slice(8)} ${new Date(date + "T00:00").toLocaleDateString("id-ID", { month: "short" })}`;

export default function Today({ s, open, goTo }: { s: Store; open: (d: Draft, hint?: string) => void; goTo: (tab: Tab) => void }) {
	const [simulating, setSimulating] = useState(false);
	const [scan, setScan] = useState("");
	const [adding, setAdding] = useState(false);
	const [day, setDay] = useState(TODAY);
	const isToday = day === TODAY;
	const l = limits(s.book, TODAY);
	const lastDay = TODAY.slice(8) === String(new Date(+TODAY.slice(0, 4), +TODAY.slice(5, 7), 0).getDate());
	const tomorrow = simulate(s.book, TODAY, 0).before.tomorrowLimit;
	const shift_ = tomorrow - l.todayLimit; // what today's result does to tomorrow's limit
	const r = isToday ? { limit: l.todayLimit, spent: l.todayLimit - l.leftToday, left: l.leftToday } : dayResult(s.book, day);
	const entries = s.entries.filter((e) => e.date === day && !e.unexplained);
	// the account checked longest ago, or never
	const stale = s.accounts.map((a) => ({ a, date: s.checks[a.id]?.date })).sort((x, y) => (x.date ?? "").localeCompare(y.date ?? ""))[0];
	const remind = stale && (!stale.date || Date.parse(TODAY) - Date.parse(stale.date) >= 5 * 864e5);

	async function onFile(file?: File) {
		if (!file) return;
		setScan(READING);
		try {
			const { default: Tesseract } = await import("tesseract.js");
			const p = parseReceipt((await Tesseract.recognize(file, "eng+ind")).data.text);
			const account = pickAccount(p, s.accounts);
			// paid into one of our own accounts (matched by its last digits only, never by bank): a Pindah Buku, not spending
			const toAccount = p.kind === "expense" && p.dest ? pickAccount({ bank: null, source: p.dest }, s.accounts) : undefined;
			const own = !!toAccount && toAccount !== account;
			setScan("");
			open(
				s.draft({ amount: p.amount, date: p.date, month: p.date.slice(0, 7), note: p.desc, kind: own ? "transfer" : p.kind, ...(account ? { account } : {}), ...(own ? { toAccount } : {}) }),
				own ? `Hasil pindai: ke ${s.account(toAccount)}, rekening sendiri, jadi dicatat sebagai Pindah Buku. Periksa lalu simpan.` : "Hasil pindai. Periksa lalu pilih kategori.",
			);
		} catch (e) {
			setScan("Gambar tidak bisa dibaca: " + String(e));
		}
	}

	return (
		<>
			<Pass
				title={isToday ? "Sisa hari ini" : day === shift(TODAY, -1) ? "Kemarin" : "Hari itu"}
				right={<Stepper what="Hari" text={`${weekday(day)} ${+day.slice(8)}/${+day.slice(5, 7)}`.toUpperCase()} prev={day.slice(8) > "01" ? () => setDay(shift(day, -1)) : undefined} next={isToday ? undefined : () => setDay(shift(day, 1))} />}
				value={idr(r.left)}
				negative={r.left < 0}
				note={`Limit ${idr(r.limit)} · terpakai ${idr(r.spent)}`}
				stamp={!isToday && r.left < 0 ? "LEBIH" : undefined}
				segs={isToday
					? [["Sisa bulan", num(l.leftMonth), l.leftMonth < 0], ["Terpakai pekan", num(l.spentWeek)], ["Sisa pekan", num(l.leftWeek), l.leftWeek < 0]]
					: [["Limit", num(r.limit)], ["Terpakai", num(r.spent)], ["Transaksi", String(entries.length)]]}
			/>

			{isToday && s.gaps.map((g) => (
				<GapCard key={g.id} e={g} s={s} explain={() => open(s.draft({ kind: g.kind, amount: g.amount, account: g.account, date: g.date, month: g.month, beforeCheck: true }), `Selisih ${s.account(g.account)} ${idr(g.amount)}. Pilih kategorinya, dan mundurkan tanggalnya kalau ingat kapan. Kalau ternyata beberapa transaksi, ubah jumlahnya; sisanya tetap menunggu.`)} />
			))}

			{!lastDay || !isToday ? (
				<section className={`fade-in flex items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-sm font-bold ${r.left < 0 ? "bg-destructive-soft text-destructive" : r.left > 0 ? "bg-good-soft text-good" : "bg-card"}`}>
					<span>{r.left < 0 ? `Lebih ${num(-r.left)}` : r.left > 0 ? `Hemat ${num(r.left)}` : "Pas"}</span>
					{isToday && (
						<span className="flex items-center gap-1">
							Limit besok {num(tomorrow)}
							{shift_ !== 0 && <>{shift_ > 0 ? <ArrowUpIcon size={14} weight="bold" /> : <ArrowDownIcon size={14} weight="bold" />}{num(Math.abs(shift_))}</>}
						</span>
					)}
				</section>
			) : null}

			{isToday && <AccountsCard s={s} />}

{isToday && remind && (
				<button className="flex w-full items-center gap-3 rounded-[14px] border border-[#F3D27A] bg-amber-soft px-3.5 py-3 text-left" onClick={() => goTo("balances")}>
					<BellIcon size={20} weight="fill" className="text-amber" />
					<span className="flex-1">
						<b className="block text-sm">Saldo {stale.a.name} belum dicek</b>
						<span className="text-xs text-amber-ink">{stale.date ? `Terakhir dicocokkan ${ago(stale.date)}` : "Belum pernah dicocokkan"}</span>
					</span>
					<span className={`${primary} min-h-9 px-3 text-xs`}>Cek</span>
				</button>
			)}

			{scan === READING && (
				// reading takes a few seconds: cover the screen so it is clear the app is working
				<div className="fade-in fixed inset-0 z-30 grid place-items-center bg-slate-900/40" role="status" aria-live="polite">
					<div className={`${card} flex items-center gap-3 px-5 py-4 font-bold`}><CircleNotchIcon size={24} weight="bold" className="motion-safe:animate-spin" />Membaca gambar…</div>
				</div>
			)}
			{scan && scan !== READING && <p role="status" className="text-sm text-muted-foreground">{scan}</p>}

			<section className={card}>
				<div className={`flex justify-between border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}>
					<span>{isToday ? "Transaksi hari ini" : niceDate(day)}</span>
					<span>Rp</span>
				</div>
				{!entries.length && <p className="py-3 text-sm text-muted-foreground">Belum ada transaksi. Ketuk +.</p>}
				{entries.map((e) => <EntryRow key={e.id} e={e} s={s} onOpen={() => open(e)} />)}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => (isToday ? goTo("history") : setDay(TODAY))}>
					{isToday ? "Lihat semua" : "Kembali ke hari ini"}
				</button>
			</section>

			<div className="pointer-events-none fixed inset-x-0 bottom-[calc(6rem+env(safe-area-inset-bottom))] z-10 mx-auto flex max-w-md justify-end px-4">
				<button aria-label="Tambah" className={`${primary} pointer-events-auto size-14 !rounded-full p-0`} onClick={() => setAdding(true)}>
					<PlusIcon size={26} weight="bold" />
				</button>
			</div>

			{adding && (
				<Sheet title={isToday ? "Tambah" : `Tambah untuk ${short(day)}`} onClose={() => setAdding(false)}>
					<button className={`${primary} w-full`} onClick={() => { setAdding(false); open(s.draft({ date: day, month: day.slice(0, 7) })); }}><PlusIcon size={18} weight="bold" />Catat</button>
					{PAGE_BUILD ? (
						<button className={`${button} w-full`} onClick={() => { setAdding(false); open(s.draft({ amount: 52_500, note: "Contoh hasil pindai", date: day, month: day.slice(0, 7) }), "Contoh saja. Pemindaian asli hanya jalan di aplikasi, bukan di halaman pratinjau."); }}>
							<CameraIcon size={18} />Pindai struk
						</button>
					) : (
						<label className={`${button} w-full cursor-pointer`}>
							<CameraIcon size={18} />Pindai struk
							<input type="file" accept="image/*" className="sr-only" onChange={(e) => { setAdding(false); void onFile(e.target.files?.[0]); }} />
						</label>
					)}
					{isToday && <button className={`${button} w-full`} onClick={() => { setAdding(false); setSimulating(true); }}><SparkleIcon size={18} />Simulasi</button>}
				</Sheet>
			)}

			{simulating && <Simulation s={s} onClose={() => setSimulating(false)} onRecord={(amount) => { setSimulating(false); open(s.draft({ amount })); }} />}
		</>
	);
}
