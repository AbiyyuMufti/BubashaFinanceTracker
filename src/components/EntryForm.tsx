import { useState } from "react";
import { addMonths, defaultMonth, fixedLines, monthSummary } from "../lib/budget";
import { idr } from "../lib/finance";
import { PEOPLE, TODAY, type Category, type Person, type Draft, type Store } from "../lib/store";
import { button, card, field, label, Money, monthName, primary, Seg } from "./bits";

const KINDS = [["expense", "Pengeluaran"], ["income", "Pemasukan"], ["transfer", "Pindah Buku"]] as const;
const PERSONAL = "personal";

export function CategoryOptions({ list }: { list: Category[] }) {
	const groups = [...new Set(list.map((c) => c.group))];
	return groups.map((g) => (
		<optgroup key={g} label={g}>
			{list.filter((c) => c.group === g).map((c) => (
				<option key={c.id} value={c.id}>{c.name}</option>
			))}
		</optgroup>
	));
}

export default function EntryForm({ s, start, hint, onClose, onSaved }: { s: Store; start: Draft; hint?: string; onClose: () => void; onSaved?: (d: Draft) => void }) {
	const [d, setD] = useState(start);
	const [monthTouched, setMonthTouched] = useState(!start.isNew || start.month !== start.date.slice(0, 7));
	const [confirmDelete, setConfirmDelete] = useState(false);
	const [busy, setBusy] = useState(false); // a save is on its way; the form stays open (and keeps what was typed) if it fails
	const [cover, setCover] = useState<string | null>(null); // a fund's shortfall: a spending account to top up from, or "free" savings
	const isSavings = (id?: string | null) => !!s.accounts.find((a) => a.id === id)?.savings;
	const fromSavings = d.kind === "expense" && isSavings(d.account);
	const fund = s.fund(d.fund);
	// a new bill bigger than the fund's cash: someone has to say where the rest comes from
	const short = fund && d.kind === "expense" && d.isNew ? d.amount - s.fundCash(fund) : 0;
	const spendAccounts = s.accounts.filter((a) => !a.savings);

	// income from a source paid late belongs to next month unless the month was chosen by hand
	const put = (change: Partial<Draft>) => {
		const next = { ...d, ...change };
		if (!monthTouched && next.date) next.month = defaultMonth(next.date, next.kind === "income" && s.category(next.item)?.type === "income");
		setD(next);
	};

	const usable = s.categories.filter((c) => !c.archived || c.id === d.item);
	const choices = usable.filter((c) => (d.kind === "income" ? c.type === "income" : d.kind === "transfer" ? c.type === "fixed" : c.type !== "income"));
	const fromSource = s.category(d.item)?.type === "income";
	const ready =
		d.amount > 0 && !!d.date &&
		(d.kind !== "expense" || !!d.item || !!d.fund) &&
		(short <= 0 || !!cover) &&
		(d.kind !== "transfer" || (!!d.account && !!d.toAccount && d.account !== d.toAccount));
	// a payment on a fixed item: show what is left of its plan, and warn before it goes over
	const line = d.kind !== "income" ? fixedLines(s.book, d.month, TODAY).find((l) => l.item === d.item) : undefined;
	const paidBefore = (line?.paid ?? 0) - (!start.isNew && start.item === d.item ? start.amount : 0);
	const over = line ? paidBefore + d.amount - line.planned : 0;
	// Hemat from other items may cover part of it, so measure what Uang Harian really loses
	const drop = over > 0 ? monthSummary(s.book, d.month, TODAY).spendingMoney - monthSummary({ ...s.book, entries: [...s.entries.filter((x) => x.id !== d.id), d] }, d.month, TODAY).spendingMoney : 0;
	const months = [...new Set([d.month, ...[-1, 0, 1].map((n) => addMonths(d.date.slice(0, 7) || d.month, n))])].sort();

	return (
		<div className="fade-in fixed inset-0 z-20 overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Transaksi">
			<form
				className="mx-auto max-w-md space-y-4 px-4 py-6"
				onSubmit={async (e) => {
					e.preventDefault();
					if (!ready || busy) return;
					setBusy(true);
					const ok = await s.saveEntry(d, short > 0 && cover && cover !== "free" ? { from: cover, amount: short } : undefined);
					setBusy(false);
					if (!ok) return;
					onClose();
					onSaved?.(d);
				}}
			>
				<h2 className="text-lg font-extrabold tracking-tight">{d.isNew ? "Tambah transaksi" : "Ubah transaksi"}</h2>
				{hint && <p className="rounded-xl bg-amber-soft px-3 py-2 text-sm text-amber-ink">{hint}</p>}
				<Seg value={d.kind} options={KINDS} onChange={(kind) => put({ kind, item: undefined, personal: false, addToDaily: false, account: d.account ?? s.accounts[0]?.id ?? null, toAccount: undefined })} />
				<div className={`${card} space-y-3 py-4`}>
					<div>
						<label className={label} htmlFor="amount">Jumlah (Rp)</label>
						<Money id="amount" className="py-3 text-2xl font-bold" value={d.amount} onChange={(amount) => put({ amount })} />
					</div>
					<div>
						<label className={label} htmlFor="item">{d.kind === "income" ? "Sumber Pemasukan" : d.kind === "transfer" ? "Biaya Wajib (opsional)" : "Kategori"}</label>
						<select id="item" className={field} value={d.item ?? ""} onChange={(e) => put({ item: e.target.value || undefined })}>
							<option value="">{d.kind === "income" ? "Lainnya" : d.kind === "transfer" ? "Tidak ada" : d.fund ? "Tidak perlu (dari dana)" : "Pilih kategori…"}</option>
							<CategoryOptions list={choices} />
						</select>
						{line && (
							<p className="mt-1 text-xs text-muted-foreground">
								Sisa anggaran {s.category(line.item)?.name}: {idr(Math.max(0, line.planned - paidBefore))} dari {idr(line.planned)}
							</p>
						)}
						{line && over > 0 && (
							<p role="alert" className="mt-2 rounded-xl bg-amber-soft px-3 py-2 text-sm font-semibold text-amber-ink">
								{s.category(line.item)?.name} jadi lebih {idr(over)} dari rencana. {drop > 0 ? `Uang Harian berkurang ${idr(drop)}.` : "Uang Harian tetap."}
							</p>
						)}
					</div>
					<div>
						<label className={label} htmlFor="account">{d.kind === "transfer" ? "Dari rekening" : "Rekening"}</label>
						<select
							id="account"
							className={field}
							value={d.account ?? PERSONAL}
							onChange={(e) => (e.target.value === PERSONAL ? put({ account: null, personal: true }) : put({ account: e.target.value, personal: d.kind === "expense" ? false : d.personal }))}
						>
							{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
							{d.kind === "expense" && <option value={PERSONAL}>Uang Pribadi</option>}
						</select>
					</div>
					{fromSavings && (
						// "free savings" is stored as the personal-money mark: same effect, Uang Harian unchanged
						<div>
							<label className={label} htmlFor="from">Dibayar dari</label>
							<select id="from" className={field} value={d.fund ?? (d.personal ? "free" : "")} onChange={(e) => { setCover(null); put(e.target.value === "free" ? { personal: true, fund: undefined } : { personal: false, fund: e.target.value || undefined }); }}>
								<option value="">Uang Harian</option>
								<option value="free">Tabungan bebas (Uang Harian tetap)</option>
								{s.funds.map((x) => <option key={x.id} value={x.id}>Dana {x.name} ({idr(s.fundCash(x))})</option>)}
							</select>
						</div>
					)}
					{short > 0 && fund && (
						<div className="space-y-2 rounded-xl bg-amber-soft px-3 py-2.5 text-sm text-amber-ink">
							<p className="font-semibold">Dana {fund.name} kurang {idr(short)}. Ambil dari:</p>
							<select aria-label="Kekurangan diambil dari" className={field} value={cover ?? ""} onChange={(e) => setCover(e.target.value || null)}>
								<option value="">Pilih…</option>
								{spendAccounts.map((a) => <option key={a.id} value={a.id}>Uang Harian, dari {a.name}</option>)}
								<option value="free">Tabungan bebas</option>
							</select>
							{s.fundWorth(fund) > s.fundCash(fund) && <p className="text-xs">Emas dana ini belum dihitung; jual dulu di Aset › Emas kalau mau dipakai.</p>}
							{cover && cover !== "free" && <p className="text-xs">Dicatat juga pindah buku {idr(short)} ke {s.account(d.account)}; Uang Harian {monthName(d.month)} berkurang segitu.</p>}
						</div>
					)}
					{d.kind === "transfer" && (
						<div>
							<label className={label} htmlFor="to">Ke rekening</label>
							<select id="to" className={field} value={d.toAccount ?? ""} onChange={(e) => put({ toAccount: e.target.value || undefined, fund: isSavings(e.target.value) ? d.fund : undefined })}>
								<option value="">Pilih rekening…</option>
								{s.accounts.filter((a) => a.id !== d.account).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
							</select>
						</div>
					)}
					{d.kind === "transfer" && isSavings(d.toAccount) && !isSavings(d.account) && s.funds.length > 0 && (
						<div>
							<label className={label} htmlFor="tofund">Untuk Dana Tahunan (opsional)</label>
							<select id="tofund" className={field} value={d.fund ?? ""} onChange={(e) => put({ fund: e.target.value || undefined })}>
								<option value="">Tidak ada</option>
								{s.funds.map((x) => <option key={x.id} value={x.id}>Dana {x.name}</option>)}
							</select>
						</div>
					)}
					{d.kind === "income" && !fromSource && (
						<div className="space-y-2 text-sm">
							<label className="flex items-center gap-2">
								<input type="checkbox" className="size-5" checked={!!d.addToDaily} onChange={(e) => put({ addToDaily: e.target.checked })} /> Tambah ke Uang Harian
							</label>
							<label className="flex items-center gap-2">
								<input type="checkbox" className="size-5" checked={!!d.personal} onChange={(e) => put({ personal: e.target.checked })} /> Bantuan Uang Pribadi
							</label>
						</div>
					)}
					<div>
						<label className={label} htmlFor="note">Catatan (opsional)</label>
						<input id="note" className={field} value={d.note} onChange={(e) => put({ note: e.target.value })} />
					</div>
					<div className="grid grid-cols-2 gap-2">
						<div>
							<label className={label} htmlFor="date">Tanggal</label>
							<input id="date" type="date" className={field} value={d.date} onChange={(e) => put({ date: e.target.value })} />
						</div>
						<div>
							<label className={label} htmlFor="month">Bulan Anggaran</label>
							<select id="month" className={field} value={d.month} onChange={(e) => { setMonthTouched(true); setD({ ...d, month: e.target.value }); }}>
								{months.map((m) => <option key={m} value={m}>{monthName(m)}</option>)}
							</select>
						</div>
					</div>
					<div>
						<label className={label} htmlFor="who">Dicatat oleh</label>
						<select id="who" className={field} value={d.who} onChange={(e) => put({ who: e.target.value as Person })}>
							{PEOPLE.map((p) => <option key={p} value={p}>{s.name(p)}</option>)}
						</select>
					</div>
				</div>
				{s.error && <p role="alert" className="rounded-xl bg-amber-soft px-3 py-2 text-sm font-semibold text-amber-ink">{s.error}</p>}
				<div className="grid grid-cols-2 gap-2">
					<button type="button" className={button} onClick={onClose}>Batal</button>
					<button type="submit" className={primary} disabled={!ready || busy}>{busy ? "Menyimpan…" : "Simpan"}</button>
				</div>
				{!d.isNew && (
					<button type="button" className={`${button} w-full text-destructive`} onClick={async () => { if (!confirmDelete) return setConfirmDelete(true); if (await s.removeEntry(d.id)) onClose(); }}>
						{confirmDelete ? "Ketuk lagi untuk menghapus" : "Hapus transaksi"}
					</button>
				)}
			</form>
		</div>
	);
}
