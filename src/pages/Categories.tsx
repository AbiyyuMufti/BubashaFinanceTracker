import { useState } from "react";
import { button, card, field, label, primary } from "../components/bits";
import type { Category, Store } from "../lib/store";

const TYPES = [["daily", "Biasa (Uang Harian)"], ["fixed", "Budget Tetap"], ["income", "Sumber Pemasukan"]] as const;

export default function Categories({ s, back }: { s: Store; back: () => void }) {
	const [name, setName] = useState("");
	const [group, setGroup] = useState("");
	const [type, setType] = useState<Category["type"]>("daily");
	const active = s.categories.filter((c) => !c.archived);
	const groups = [...new Set(active.map((c) => c.group))];
	// a used category keeps its type, so past months do not change
	const used = (id: string) => s.entries.some((e) => e.item === id) || s.plan.some((p) => p.item === id);
	const edit = (id: string, change: Partial<Category>) => s.set({ categories: s.categories.map((c) => (c.id === id ? { ...c, ...change } : c)) });

	return (
		<>
			<button className={button} onClick={back}>← Kembali</button>
			<form
				className={`${card} space-y-3 py-4`}
				onSubmit={(e) => {
					e.preventDefault();
					if (!name.trim() || !group.trim()) return;
					s.set({ categories: [...s.categories, { id: "cat-" + Date.now(), name: name.trim(), group: group.trim(), type }] });
					setName("");
				}}
			>
				<h2 className="font-bold">Kategori baru</h2>
				<div><label className={label} htmlFor="c-name">Nama</label><input id="c-name" className={field} value={name} onChange={(e) => setName(e.target.value)} /></div>
				<div>
					<label className={label} htmlFor="c-group">Grup</label>
					<input id="c-group" list="groups" className={field} value={group} onChange={(e) => setGroup(e.target.value)} />
					<datalist id="groups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
				</div>
				<div>
					<label className={label} htmlFor="c-type">Jenis</label>
					<select id="c-type" className={field} value={type} onChange={(e) => setType(e.target.value as Category["type"])}>
						{TYPES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
					</select>
				</div>
				<button className={`${primary} w-full`} disabled={!name.trim() || !group.trim()}>Tambah kategori</button>
			</form>
			{groups.map((g) => (
				<section key={g} className={`${card} space-y-2 py-4`}>
					<h2 className="font-bold">{g}</h2>
					{active.filter((c) => c.group === g).map((c) => (
						<div key={c.id} className="flex items-center gap-2">
							<input aria-label="Nama kategori" className={field} value={c.name} onChange={(e) => edit(c.id, { name: e.target.value })} />
							<select aria-label={`Jenis ${c.name}`} className={`${field} max-w-32`} value={c.type} disabled={used(c.id)} onChange={(e) => edit(c.id, { type: e.target.value as Category["type"] })}>
								{TYPES.map(([v, n]) => <option key={v} value={v}>{n}</option>)}
							</select>
							<button className={button} aria-label={`Arsipkan ${c.name}`} onClick={() => edit(c.id, { archived: true })}>✕</button>
						</div>
					))}
				</section>
			))}
		</>
	);
}
