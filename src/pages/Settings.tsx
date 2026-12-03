import { useState } from "react";
import { button, card, field, label, Money, primary, Seg } from "../components/bits";
import { PEOPLE, TODAY, type Person, type Store } from "../lib/store";

const cell = (v: unknown) => {
	let text = String(v ?? "");
	if (/^[=+\-@]/.test(text)) text = "'" + text; // spreadsheets must not run a note as a formula
	return `"${text.replaceAll('"', '""')}"`;
};

function download(s: Store) {
	const head = ["tanggal", "bulan", "jenis", "jumlah", "rekening", "ke", "kategori", "catatan", "oleh"];
	const rows = s.entries.map((e) => [e.date, e.month, e.kind, e.amount, s.account(e.account), e.toAccount ? s.account(e.toAccount) : "", s.category(e.item)?.name, e.note, s.name(s.owner(e))]);
	const url = URL.createObjectURL(new Blob([[head, ...rows].map((r) => r.map(cell).join(",")).join("\n")], { type: "text/csv" }));
	Object.assign(document.createElement("a"), { href: url, download: `bubasha-${TODAY}.csv` }).click();
	URL.revokeObjectURL(url);
}

export default function Settings({ s, openCategories, signOut }: { s: Store; openCategories: () => void; signOut: () => void }) {
	const [name, setName] = useState("");
	const [confirmReset, setConfirmReset] = useState(false);
	const edit = (id: string, change: { name?: string; starting?: number; owner?: Person }) => s.set({ accounts: s.accounts.map((a) => (a.id === id ? { ...a, ...change } : a)) });
	return (
		<>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Rekening</h2>
				<p className="text-xs text-muted-foreground">Nama, pemilik, dan saldo awal</p>
				{s.accounts.map((a) => (
					<div key={a.id} className="flex gap-2">
						<input aria-label="Nama rekening" className={field} value={a.name} onChange={(e) => edit(a.id, { name: e.target.value })} />
						<select aria-label={`Pemilik ${a.name}`} className={`${field} max-w-24`} value={a.owner} onChange={(e) => edit(a.id, { owner: e.target.value as Person })}>
							{PEOPLE.map((p) => <option key={p} value={p}>{s.name(p)}</option>)}
						</select>
						<Money id={"open-" + a.id} className="max-w-32 text-right" value={a.starting} onChange={(starting) => edit(a.id, { starting })} />
					</div>
				))}
				<form
					className="flex gap-2"
					onSubmit={(e) => {
						e.preventDefault();
						if (!name.trim()) return;
						s.set({ accounts: [...s.accounts, { id: "acc-" + Date.now(), name: name.trim(), starting: 0, owner: s.who }] });
						setName("");
					}}
				>
					<input aria-label="Rekening baru" placeholder="Rekening baru" className={field} value={name} onChange={(e) => setName(e.target.value)} />
					<button className={primary}>Tambah</button>
				</form>
			</section>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Nama suami dan istri</h2>
				<div className="grid grid-cols-2 gap-2">
					{PEOPLE.map((p) => (
						<div key={p}>
							<label className={label} htmlFor={"name-" + p}>{p}</label>
							<input id={"name-" + p} className={field} value={s.names[p]} onChange={(e) => s.set({ names: { ...s.names, [p]: e.target.value } })} />
						</div>
					))}
				</div>
			</section>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Kategori</h2>
				<button className={`${button} w-full`} onClick={openCategories}>Kelola Kategori</button>
			</section>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Data</h2>
				{import.meta.env.VITE_PROTOTYPE_PAGE ? (
					<p className="text-sm text-muted-foreground">Unduh CSV tidak bisa di halaman pratinjau.</p>
				) : (
					<button className={`${button} w-full`} onClick={() => download(s)}>Unduh semua data (CSV)</button>
				)}
				<button className={`${button} w-full text-destructive`} onClick={() => { if (!confirmReset) return setConfirmReset(true); s.reset(); setConfirmReset(false); }}>
					{confirmReset ? "Ketuk lagi: kembalikan data contoh" : "Ulang data contoh"}
				</button>
			</section>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Masuk sebagai</h2>
				<Seg value={s.who} options={PEOPLE.map((p) => [p, s.name(p)] as const)} onChange={(who) => s.set({ who })} />
				<button className={`${button} w-full`} onClick={signOut}>Keluar</button>
			</section>
		</>
	);
}
