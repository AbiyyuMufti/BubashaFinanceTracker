import { useState } from "react";
import { BellIcon, CameraIcon, PlusIcon, SparkleIcon } from "@phosphor-icons/react";
import { button, card, EntryRow, Hero, label, Money, primary } from "../components/bits";
import { limits, simulate } from "../lib/budget";
import { idr, niceDate, parseReceipt } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

const PAGE_BUILD = !!import.meta.env.VITE_PROTOTYPE_PAGE; // the online preview cannot run the scanner

function Simulation({ s, onClose, onRecord }: { s: Store; onClose: () => void; onRecord: (amount: number) => void }) {
	const [amount, setAmount] = useState(0);
	const { before, after } = simulate(s.book, TODAY, amount);
	const rows = [["Sisa Hari Ini", "leftToday"], ["Sisa Minggu Ini", "leftWeek"], ["Sisa Uang Harian Bulan Ini", "leftMonth"], ["Limit besok", "tomorrowLimit"]] as const;
	const verdict =
		after.leftMonth < 0 ? ["bg-red-100 text-red-800", `Akan Pinjam dari Bulan Depan ${idr(-after.leftMonth)}.`]
		: after.leftWeek < 0 ? ["bg-amber-100 text-amber-800", "Lewat limit minggu ini, bulan ini masih aman."]
		: after.leftToday < 0 ? ["bg-amber-100 text-amber-800", "Lewat limit hari ini, minggu dan bulan ini masih aman."]
		: ["bg-emerald-100 text-emerald-800", "Aman."];
	return (
		<div className="fixed inset-0 z-20 overflow-y-auto bg-muted" role="dialog" aria-modal="true" aria-label="Simulasi">
			<div className="mx-auto max-w-md space-y-4 px-4 py-6">
				<h2 className="text-lg font-semibold">Kalau saya beli…</h2>
				<div>
					<label className={label} htmlFor="sim">Harga (Rp)</label>
					<Money id="sim" className="py-3 text-3xl font-bold" value={amount} onChange={setAmount} />
				</div>
				{amount > 0 && <p className={`rounded-2xl px-4 py-3 text-sm font-semibold ${verdict[0]}`}>{verdict[1]}</p>}
				<div className={`${card} space-y-3 text-sm`}>
					{rows.map(([name, key]) => (
						<div key={key} className="flex items-baseline justify-between gap-3 tabular-nums">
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

export default function Today({ s, open, goTo }: { s: Store; open: (d: Draft, hint?: string) => void; goTo: (tab: "balances" | "history") => void }) {
	const [simulating, setSimulating] = useState(false);
	const [scan, setScan] = useState("");
	const l = limits(s.book, TODAY);
	const spentToday = l.todayLimit - l.leftToday;
	const used = l.todayLimit > 0 ? Math.min(1, spentToday / l.todayLimit) : 1;
	const todays = s.entries.filter((e) => e.date === TODAY);
	const lastCheck = Object.values(s.checks).map((c) => c.date).sort().at(-1);
	const daysSince = lastCheck ? Math.round((Date.parse(TODAY) - Date.parse(lastCheck)) / 864e5) : null;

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

	const action = "flex flex-col items-center gap-2 rounded-3xl p-3 text-xs font-semibold shadow-sm cursor-pointer";
	const bubble = "grid size-11 place-items-center rounded-full";
	return (
		<>
			<Hero title="Sisa Hari Ini" value={idr(l.leftToday)} negative={l.leftToday < 0}>
				<div className="look-bar mt-4 h-2.5 overflow-hidden rounded-full bg-(--hero-tile)">
					<div className={`h-full rounded-full ${l.leftToday < 0 ? "bg-destructive" : "bg-primary"}`} style={{ width: `${used * 100}%` }} />
				</div>
				<div className="look-ring mx-auto mt-4 size-32 place-items-center rounded-full" style={{ background: `conic-gradient(${l.leftToday < 0 ? "var(--destructive)" : "var(--primary)"} ${used * 360}deg, var(--hero-tile) 0)` }}>
					<div className="grid size-24 place-items-center rounded-full bg-white text-center text-xl font-bold">
						<span>{Math.round(used * 100)}%<span className="block text-[11px] font-normal">terpakai</span></span>
					</div>
				</div>
				<div className="mt-2 flex justify-between gap-2 text-xs text-(--hero-muted) tabular-nums">
					<span>Terpakai {idr(spentToday)}</span>
					<span>Limit Hari Ini {idr(l.todayLimit)}</span>
				</div>
				<div className="mt-4 grid grid-cols-2 gap-2 text-left">
					{([["Sisa Minggu Ini", l.leftWeek], ["Sisa Uang Harian Bulan Ini", l.leftMonth]] as const).map(([k, v]) => (
						<div key={k} className="rounded-2xl bg-(--hero-tile) px-3 py-2">
							<div className="text-[11px] text-(--hero-muted)">{k}</div>
							<div className={`font-semibold tabular-nums ${v < 0 ? "text-destructive" : ""}`}>{idr(v)}</div>
						</div>
					))}
				</div>
			</Hero>

			<div className="grid grid-cols-3 gap-2">
				<button className={`${action} bg-primary text-primary-foreground`} onClick={() => open(s.draft())}>
					<span className={`${bubble} bg-white/20`}><PlusIcon size={22} weight="bold" /></span>Tambah
				</button>
				{PAGE_BUILD ? (
					<button className={`${action} bg-card`} onClick={() => open(s.draft({ amount: 52_500, note: "Contoh hasil pindai" }), "Contoh saja. Pemindaian asli hanya jalan di aplikasi, bukan di halaman pratinjau.")}>
						<span className={`${bubble} bg-primary/10 text-primary`}><CameraIcon size={22} weight="duotone" /></span>Pindai
					</button>
				) : (
					<label className={`${action} bg-card`}>
						<span className={`${bubble} bg-primary/10 text-primary`}><CameraIcon size={22} weight="duotone" /></span>Pindai
						<input type="file" accept="image/*" className="sr-only" onChange={(e) => void onFile(e.target.files?.[0])} />
					</label>
				)}
				<button className={`${action} bg-card`} onClick={() => setSimulating(true)}>
					<span className={`${bubble} bg-primary/10 text-primary`}><SparkleIcon size={22} weight="duotone" /></span>Simulasi
				</button>
			</div>
			{scan && <p role="status" className="text-sm text-muted-foreground">{scan}</p>}

			{(daysSince === null || daysSince >= 5) && (
				<button className="flex w-full items-center gap-2 rounded-2xl bg-amber-100 px-4 py-3 text-left text-sm text-amber-800" onClick={() => goTo("balances")}>
					<BellIcon size={20} weight="fill" />
					<span>{daysSince === null ? "Belum pernah cek saldo." : `Sudah ${daysSince} hari tidak cek saldo.`} <b>Cek Saldo</b></span>
				</button>
			)}

			<section className={card}>
				<div className="flex items-baseline justify-between">
					<h2 className="font-semibold">Transaksi hari ini</h2>
					<button className="text-sm font-semibold text-primary" onClick={() => goTo("history")}>Semua</button>
				</div>
				{!todays.length && <p className="mt-2 text-sm text-muted-foreground">Belum ada. Ketuk Tambah ({niceDate(TODAY)}).</p>}
				{todays.map((e) => <EntryRow key={e.id} e={e} s={s} onOpen={() => open(e)} />)}
			</section>

			{simulating && <Simulation s={s} onClose={() => setSimulating(false)} onRecord={(amount) => { setSimulating(false); open(s.draft({ amount })); }} />}
		</>
	);
}
