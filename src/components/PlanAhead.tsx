// "Rencana belanja": try spending on later days of this month. Only date, amount and note are ever saved.
import { useState } from "react";
import { PlusIcon, TrashIcon, XIcon } from "@phosphor-icons/react";
import { dayResult, limits, monthSummary, planAhead, type PlanRow } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Store } from "../lib/store";
import { button, card, Chip, field, label, Money, num, primary } from "./bits";

const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `${Math.round(n / 1e3)} rb`);
const month = TODAY.slice(0, 7);
const days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
const date = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
const tomorrow = date(Math.min(days, +TODAY.slice(8) + 1));
const EMPTY: PlanRow = { date: tomorrow, amount: 0, note: "" };

export default function PlanAhead({ s, onClose }: { s: Store; onClose: () => void }) {
	const [rows, setRows] = useState<PlanRow[]>([EMPTY]);
	const [id, setId] = useState<string>(); // the saved scenario being edited
	const [name, setName] = useState("");
	const [daily, setDaily] = useState<number>(); // chosen spending per ordinary day; unset = the average

	const dom = +TODAY.slice(8);
	const sum = monthSummary(s.book, month, TODAY);
	// days without a row still cost money: the average so far, or today's limit while there is too little to average
	const usual = dom < 3 ? limits(s.book, TODAY).todayLimit : Math.round(sum.spent / dom);
	const perDay = daily ?? usual;
	const r = planAhead(sum.spendingMoney, sum.spent, TODAY, perDay, rows);

	// what really happened up to today, added up day by day
	const past = Array.from({ length: dom }, (_, i) => dayResult(s.book, date(i + 1)).spent).reduce((all, spent) => [...all, all[all.length - 1] + spent], [0]);
	const W = 320, H = 130;
	const top = Math.max(sum.spendingMoney, sum.spent, r.end, 1) * 1.06;
	const x = (d: number) => (d / days) * W;
	const y = (v: number) => H - (v / top) * H;
	const line = (key: "total" | "base") => [`${x(dom)},${y(sum.spent)}`, ...r.points.map((p) => `${x(p.day)},${y(p[key])}`)].join(" ");
	const bad = r.outDay !== null;

	const edit = (i: number, change: Partial<PlanRow>) => setRows(rows.map((row, k) => (k === i ? { ...row, ...change } : row)));
	const load = (scenario?: Store["scenarios"][number]) => {
		setId(scenario?.id);
		setName(scenario?.name ?? "");
		setRows(scenario?.rows ?? [EMPTY]);
		setDaily(scenario?.daily);
	};
	const save = () => {
		const next = { id: id ?? "plan-" + Date.now(), name: name.trim(), rows: rows.filter((row) => row.amount > 0), daily };
		s.set({ scenarios: [...s.scenarios.filter((x) => x.id !== next.id), next] });
		setId(next.id);
	};

	return (
		<div className="fade-in fixed inset-0 z-20 overflow-y-auto bg-background" role="dialog" aria-modal="true" aria-label="Rencana belanja">
			<div className="mx-auto max-w-md space-y-3.5 px-4 py-6">
				<div className="flex items-center justify-between">
					<h2 className="text-lg font-extrabold tracking-tight">Rencana belanja</h2>
					<button className="grid size-9 place-items-center rounded-full bg-card" aria-label="Tutup" onClick={onClose}><XIcon size={16} weight="bold" /></button>
				</div>

				{s.scenarios.length > 0 && (
					<div className="flex gap-1.5 overflow-x-auto">
						<Chip on={!id} onClick={() => load()}>Baru</Chip>
						{s.scenarios.map((x) => <Chip key={x.id} on={x.id === id} onClick={() => load(x)}>{x.name}</Chip>)}
					</div>
				)}

				<section className={`flex items-center justify-between gap-2 rounded-[14px] px-3.5 py-2.5 text-sm font-bold ${bad ? "bg-destructive-soft text-destructive" : "bg-good-soft text-good"}`}>
					<span>{bad ? `Habis tgl ${r.outDay}` : "Aman"}</span>
					<span>{r.end > sum.spendingMoney ? `Kurang ${num(r.end - sum.spendingMoney)}` : `Sisa ${num(sum.spendingMoney - r.end)}`}</span>
				</section>

				<section className={`${card} py-3.5`}>
					<svg viewBox={`-2 -6 ${W + 4} ${H + 24}`} className="w-full" role="img" aria-label={`Dengan rencana, akhir bulan terpakai ${idr(r.end)} dari ${idr(sum.spendingMoney)}`}>
						<line x1={0} y1={H} x2={W} y2={H} stroke="var(--border)" />
						<line x1={0} y1={y(sum.spendingMoney)} x2={W} y2={y(sum.spendingMoney)} stroke="var(--muted-foreground)" strokeDasharray="4 4" />
						<text x={0} y={y(sum.spendingMoney) - 4} fontSize={10} fontWeight={600} fill="var(--muted-foreground)">Uang Harian {short(sum.spendingMoney)}</text>
						<line x1={x(dom)} y1={0} x2={x(dom)} y2={H} stroke="var(--input)" />
						<polyline points={past.map((v, i) => `${x(i)},${y(v)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinejoin="round" />
						<circle cx={x(dom)} cy={y(sum.spent)} r={4} fill="var(--primary)" />
						<text x={0} y={H + 16} fontSize={10} fill="var(--muted-foreground)">1</text>
						<polyline points={line("base")} fill="none" stroke="var(--muted-foreground)" strokeWidth={1.5} strokeDasharray="2 4" strokeLinecap="round" />
						<polyline points={line("total")} fill="none" stroke={bad ? "var(--destructive)" : "var(--good)"} strokeWidth={2.5} strokeLinejoin="round" />
						{r.points.filter((p) => p.extra > 0).map((p) => <circle key={p.day} cx={x(p.day)} cy={y(p.total)} r={4} fill={bad ? "var(--destructive)" : "var(--good)"} />)}
						<text x={x(dom)} y={H + 16} fontSize={10} fill="var(--muted-foreground)" textAnchor="middle">Hari ini · {dom}</text>
						<text x={W} y={H + 16} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">{days}</text>
					</svg>
					<p className="mt-1 text-[11px] font-semibold text-muted-foreground">Navy: sudah terjadi · warna: dengan rencana · titik-titik: tanpa rencana.</p>
				</section>

				<section className={`${card} space-y-2 py-3.5`}>
					<label className={label} htmlFor="daily">Belanja harian (di luar rencana)</label>
					<div className="flex gap-2">
						<Money id="daily" className="text-right" value={perDay} onChange={setDaily} />
						<button className={`${button} shrink-0`} onClick={() => setDaily(r.safe)}>Pakai yang aman</button>
					</div>
					<div className="flex justify-between text-xs text-muted-foreground">
						<span>{r.safe > 0 ? `Aman maks ${num(r.safe)} per hari` : "Rencana melebihi sisa uang"}</span>
						{daily !== undefined && <button className="font-bold underline" onClick={() => setDaily(undefined)}>Rata-rata {num(usual)}</button>}
					</div>
				</section>

				{rows.map((row, i) => {
					const outdated = row.date <= TODAY;
					const point = r.points.find((p) => date(p.day) === row.date);
					return (
						<section key={i} className={`${card} space-y-2 py-3`}>
							<div className="flex gap-2">
								<input aria-label="Tanggal" type="date" className={`${field} max-w-40`} min={tomorrow} max={date(days)} value={row.date} onChange={(e) => edit(i, { date: e.target.value })} />
								<Money id={"ahead-" + i} className="text-right" value={row.amount} onChange={(amount) => edit(i, { amount })} />
							</div>
							<div className="flex gap-2">
								<input aria-label="Catatan" placeholder="Catatan" className={field} value={row.note} onChange={(e) => edit(i, { note: e.target.value })} />
								<button aria-label="Hapus baris" className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground" onClick={() => setRows(rows.filter((_, k) => k !== i))}><TrashIcon size={18} /></button>
							</div>
							{outdated ? (
								<p className="text-xs font-bold text-amber-ink">Kedaluwarsa · tidak dihitung</p>
							) : point ? (
								<p className="text-xs text-muted-foreground">Limit hari itu <b className={point.limit < 0 ? "text-destructive" : "text-foreground"}>{num(point.limit)}</b></p>
							) : (
								<p className="text-xs font-bold text-amber-ink">Di luar bulan ini · tidak dihitung</p>
							)}
						</section>
					);
				})}
				<button className={`${button} w-full`} onClick={() => setRows([...rows, EMPTY])}><PlusIcon size={16} weight="bold" />Tambah baris</button>

				<section className={`${card} space-y-2 py-3.5`}>
					<label className={label} htmlFor="plan-name">Simpan sebagai</label>
					<div className="flex gap-2">
						<input id="plan-name" className={field} placeholder="Liburan akhir tahun" value={name} onChange={(e) => setName(e.target.value)} />
						<button className={primary} disabled={!name.trim() || !rows.some((row) => row.amount > 0)} onClick={save}>Simpan</button>
					</div>
					{id && <button className="w-full py-1 text-xs font-bold text-destructive" onClick={() => { s.set({ scenarios: s.scenarios.filter((x) => x.id !== id) }); load(); }}>Hapus rencana ini</button>}
					<p className="text-xs text-muted-foreground">Tidak masuk catatan dan tidak mengubah limit.</p>
				</section>
			</div>
		</div>
	);
}
