import { Fragment, useState } from "react";
import { button, caps, card, field, label, Money, primary, Sheet } from "../components/bits";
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
	const [adding, setAdding] = useState<{ name: string; owner: Person; starting: number; gold: boolean } | null>(null);
	return (
		<>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Rekening</h2>
				<p className="text-xs text-muted-foreground">Nama dan pemilik</p>
				{[...s.accounts, ...s.goldAccounts].map((a, i) => (
					<Fragment key={a.id}>
					{i === s.accounts.length && <div className={`pt-1 ${caps} text-[#854D0E]`}>Rekening emas · menyimpan emas, bukan uang</div>}
					<div className="flex gap-2">
						{/* keyed by the saved name, so a reload shows what the database holds */}
						<input key={a.name} aria-label="Nama rekening" className={field} defaultValue={a.name} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== a.name) s.saveAccount({ id: a.id, name }); }} />
						<select aria-label={`Pemilik ${a.name}`} className={`${field} max-w-24`} value={a.owner} onChange={(e) => s.saveAccount({ id: a.id, owner: e.target.value as Person })}>
							{PEOPLE.map((p) => <option key={p} value={p}>{s.name(p)}</option>)}
						</select>
					</div>
					</Fragment>
				))}
				<button className={`${primary} w-full`} onClick={() => setAdding({ name: "", owner: s.who, starting: 0, gold: false })}>Tambah rekening</button>
			</section>
			{adding && (
				<Sheet title="Rekening baru" onClose={() => setAdding(null)}>
					<form
						className="space-y-3"
						onSubmit={(e) => {
							e.preventDefault();
							if (!adding.name.trim()) return;
							void s.saveAccount({ name: adding.name.trim(), owner: adding.owner, starting: adding.starting, gold: adding.gold }).then((ok) => ok && setAdding(null));
						}}
					>
						<div className={`${card} space-y-3 py-4`}>
							<div><label className={label} htmlFor="new-name">Nama rekening</label><input id="new-name" className={field} placeholder="mis. BSI Harian (123)" value={adding.name} onChange={(e) => setAdding({ ...adding, name: e.target.value })} /></div>
							<div><label className={label} htmlFor="new-owner">Pemilik</label>
								<select id="new-owner" className={field} value={adding.owner} onChange={(e) => setAdding({ ...adding, owner: e.target.value as Person })}>
									{PEOPLE.map((p) => <option key={p} value={p}>{s.name(p)}</option>)}
								</select>
							</div>
							<label className="flex items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={adding.gold} onChange={(e) => setAdding({ ...adding, gold: e.target.checked })} /> Rekening emas (menyimpan emas, bukan uang)</label>
							{!adding.gold && <div><label className={label} htmlFor="new-starting">Saldo awal</label><Money id="new-starting" value={adding.starting} onChange={(starting) => setAdding({ ...adding, starting })} /></div>}
						</div>
						<p className="text-xs text-muted-foreground">{adding.gold ? "Emasnya dicatat lewat Aset › Emas › Beli emas, dengan \"Disimpan di\" rekening ini." : "Saldo awal tidak bisa diubah setelah disimpan."}</p>
						<button className={`${primary} w-full`} disabled={!adding.name.trim()}>Simpan</button>
					</form>
				</Sheet>
			)}
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Nama suami dan istri</h2>
				<div className="grid grid-cols-2 gap-2">
					{PEOPLE.map((p) => (
						<div key={p}>
							<label className={label} htmlFor={"name-" + p}>{p}</label>
							<input key={s.names[p]} id={"name-" + p} className={field} defaultValue={s.names[p]} onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== s.names[p]) s.saveName(p, name); }} />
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
			</section>
			<section className={`${card} space-y-3 py-4`}>
				<h2 className="font-bold">Masuk sebagai</h2>
				<p className="text-sm">{s.name(s.who)}</p>
				<button className={`${button} w-full`} onClick={signOut}>Keluar</button>
			</section>
		</>
	);
}
