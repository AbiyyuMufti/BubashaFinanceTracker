import { useState } from "react";
import { BellIcon, CameraIcon, PlusIcon, SparkleIcon } from "@phosphor-icons/react";
import type { Tab } from "../App";
import { ago, button, caps, card, EntryRow, GapCard, label, Money, num, Pass, primary, Stepper } from "../components/bits";
import { dayResult, limits, simulate } from "../lib/budget";
import { idr, iso, niceDate, parseReceipt } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

const PAGE_BUILD = !!import.meta.env.VITE_PROTOTYPE_PAGE; // the online preview cannot run the scanner

function Simulation({ s, onClose, onRecord }: { s: Store; onClose: () => void; onRecord: (amount: number) => void }) {
	const [amount, setAmount] = useState(0);
	const { before, after } = simulate(s.book, TODAY, amount);
	const rows = [["Sisa Hari Ini", "leftToday"], ["Sisa Minggu Ini", "leftWeek"], ["Sisa Uang Harian Bulan Ini", "leftMonth"], ["Limit besok", "tomorrowLimit"]] as const;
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
	const [day, setDay] = useState(TODAY);
	const isToday = day === TODAY;
	const l = limits(s.book, TODAY);
	const tomorrow = simulate(s.book, TODAY, 0).before.tomorrowLimit;
	const r = isToday ? { limit: l.todayLimit, spent: l.todayLimit - l.leftToday, left: l.leftToday } : dayResult(s.book, day);
	const entries = s.entries.filter((e) => e.date === day && !e.unexplained);
	// the account checked longest ago, or never
	const stale = s.accounts.map((a) => ({ a, date: s.checks[a.id]?.date })).sort((x, y) => (x.date ?? "").localeCompare(y.date ?? ""))[0];
	const remind = stale && (!stale.date || Date.parse(TODAY) - Date.parse(stale.date) >= 5 * 864e5);

	async function onFile(file?: File) {
		if (!file) return;
		setScan("Membaca gambar…");
		try {
			const { default: Tesseract } = await import("tesseract.js");
			const p = parseReceipt((await Tesseract.recognize(file, "eng+ind")).data.text);
			const account = s.accounts.find((a) => p.account && a.name.includes(p.account))?.id;
			setScan("");
			open(s.draft({ amount: p.amount, date: p.date, month: p.date.slice(0, 7), note: p.desc, kind: p.kind, ...(account ? { account } : {}) }), "Hasil pindai. Periksa lalu pilih kategori.");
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
					? [["Minggu", num(l.leftWeek), l.leftWeek < 0], ["Bulan", num(l.leftMonth), l.leftMonth < 0], ["Besok", num(tomorrow)]]
					: [["Limit", num(r.limit)], ["Terpakai", num(r.spent)], ["Transaksi", String(entries.length)]]}
			/>

			{isToday && s.gaps.map((g) => (
				<GapCard key={g.id} e={g} s={s} explain={() => open(s.draft({ kind: g.kind, amount: g.amount, account: g.account }), `Selisih ${s.account(g.account)} ${idr(g.amount)}. Pilih kategorinya. Kalau ternyata beberapa transaksi, ubah jumlahnya; sisanya tetap menunggu.`)} />
			))}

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

			<div className="grid grid-cols-2 gap-2">
				{PAGE_BUILD ? (
					<button className={button} onClick={() => open(s.draft({ amount: 52_500, note: "Contoh hasil pindai", date: day, month: day.slice(0, 7) }), "Contoh saja. Pemindaian asli hanya jalan di aplikasi, bukan di halaman pratinjau.")}>
						<CameraIcon size={18} />Pindai struk
					</button>
				) : (
					<label className={`${button} cursor-pointer`}>
						<CameraIcon size={18} />Pindai struk
						<input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
					</label>
				)}
				<button className={button} disabled={!isToday} onClick={() => setSimulating(true)}><SparkleIcon size={18} />Simulasi</button>
			</div>
			{scan && <p role="status" className="text-sm text-muted-foreground">{scan}</p>}

			<section className={card}>
				<div className={`flex justify-between border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}>
					<span>{isToday ? "Transaksi hari ini" : niceDate(day)}</span>
					<span>Rp</span>
				</div>
				{!entries.length && <p className="py-3 text-sm text-muted-foreground">Belum ada transaksi. Ketuk Catat.</p>}
				{entries.map((e) => <EntryRow key={e.id} e={e} s={s} onOpen={() => open(e)} />)}
				<button className="w-full border-t border-border py-3 text-center text-xs font-bold" onClick={() => (isToday ? goTo("history") : setDay(TODAY))}>
					{isToday ? "Lihat semua" : "Kembali ke hari ini"}
				</button>
			</section>

			<div className="pointer-events-none fixed inset-x-0 bottom-24 z-10 mx-auto flex max-w-md justify-end px-4">
				<button className={`${primary} pointer-events-auto min-h-13 px-5 text-[15px]`} onClick={() => open(s.draft({ date: day, month: day.slice(0, 7) }))}>
					<PlusIcon size={20} weight="bold" />{isToday ? "Catat" : `Catat untuk ${short(day)}`}
				</button>
			</div>

			{simulating && <Simulation s={s} onClose={() => setSimulating(false)} onRecord={(amount) => { setSimulating(false); open(s.draft({ amount })); }} />}
		</>
	);
}
