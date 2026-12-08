// Ringkasan: evaluation of a month and a week. Charts are plain SVG, no library.
import { useState, type ReactNode } from "react";
import { CaretDownIcon, CaretLeftIcon, CaretRightIcon, CheckCircleIcon, CheckIcon } from "@phosphor-icons/react";
import { Bar, button, caps, card, Chip, EntryRow, num, Pass, shortMonth, Stepper } from "../components/bits";
import { addMonths, dayResult, fixedLines, fundCollected, fundLines, isDone, monthSummary, projection } from "../lib/budget";
import PlanAhead from "../components/PlanAhead";
import { idr } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `${Math.round(n / 1e3)} rb`);
const addDays = (date: string, n: number) => new Date(Date.parse(date + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const monday = (date: string) => addDays(date, -((new Date(date + "T00:00:00Z").getUTCDay() + 6) % 7));
const dayMonth = (date: string) => `${+date.slice(8)} ${new Date(date + "T00:00:00Z").toLocaleDateString("id-ID", { month: "short", timeZone: "UTC" })}`;
const DAYS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
type View = "daily" | "fixed" | "funds";
const VIEWS: Record<View, string> = { daily: "Uang Harian", fixed: "Biaya Wajib", funds: "Dana Tahunan" };
const COLORS = ["#0F172A", "#E8A400", "#2563EB", "#7C3AED", "#15803D", "#94A3B8", "#DB2777", "#0891B2"];

function Chart({ title, aside, children, legend }: { title: ReactNode; aside?: ReactNode; children: ReactNode; legend?: ReactNode }) {
	return (
		<section className={`${card} py-3.5`}>
			<div className="mb-2 flex items-center justify-between">
				{typeof title === "string" ? <h2 className="font-bold">{title}</h2> : title}
				{aside && <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">{aside}</span>}
			</div>
			{children}
			{legend && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-muted-foreground">{legend}</div>}
		</section>
	);
}
const Key = ({ color, dashed, children }: { color: string; dashed?: boolean; children: ReactNode }) => (
	<span className="flex items-center gap-1.5"><span className={`w-3.5 ${dashed ? "border-t-2 border-dashed" : "h-2 rounded-sm"}`} style={dashed ? { borderColor: color } : { background: color }} />{children}</span>
);
const Arrow = ({ dir, onClick, label }: { dir: "l" | "r"; onClick?: () => void; label: string }) => (
	<button aria-label={label} disabled={!onClick} onClick={onClick} className="grid size-7 place-items-center rounded-full bg-muted disabled:opacity-30">
		{dir === "l" ? <CaretLeftIcon size={13} weight="bold" /> : <CaretRightIcon size={13} weight="bold" />}
	</button>
);

type Part = { key: string; label: string; value: number };

/** A donut that can be tapped slice by slice; the list under it does the same for thumbs that miss. */
function Donut({ parts, total, sel, onSel, onPick }: { parts: Part[]; total: number; sel?: string; onSel: (key?: string) => void; onPick: (key: string) => void }) {
	const chosen = parts.find((p) => p.key === sel);
	const starts = parts.map((_, i) => parts.slice(0, i).reduce((t, p) => t + (p.value / (total || 1)) * 100, 0));
	return (
		<div>
			<svg viewBox="0 0 42 42" className="mx-auto w-44" role="img" aria-label={`Total ${idr(total)}`}>
				<circle cx={21} cy={21} r={15.9155} fill="none" stroke="var(--border)" strokeWidth={6} />
				{parts.map((p, i) => {
					const pct = (p.value / (total || 1)) * 100;
					return (
						<circle key={p.key} cx={21} cy={21} r={15.9155} fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={6} strokeDasharray={`${Math.max(0, pct - 0.6)} ${100 - Math.max(0, pct - 0.6)}`} strokeDashoffset={25 - starts[i]} className="cursor-pointer transition-opacity" opacity={sel && sel !== p.key ? 0.3 : 1} role="button" tabIndex={0} aria-label={`${p.label} ${idr(p.value)}`} onClick={() => onSel(sel === p.key ? undefined : p.key)} onKeyDown={(e) => e.key === "Enter" && onSel(sel === p.key ? undefined : p.key)} />
					);
				})}
				<text x={21} y={19} textAnchor="middle" fontSize={chosen ? 3 : 2.6} fill="var(--muted-foreground)">{chosen ? chosen.label : "terpakai"}</text>
				<text x={21} y={24.5} textAnchor="middle" fontSize={4.6} fontWeight={800} fill="var(--foreground)">{short(chosen ? chosen.value : total)}</text>
				{chosen && <text x={21} y={28} textAnchor="middle" fontSize={2.6} fill="var(--muted-foreground)">{Math.round((chosen.value / (total || 1)) * 100)}%</text>}
			</svg>
			<div className="mt-3">
				{parts.map((p, i) => (
					<button key={p.key} className={`flex w-full items-center gap-2.5 border-b border-border py-2 text-left text-sm last:border-0 ${sel === p.key ? "bg-muted" : ""}`} onClick={() => onPick(p.key)}>
						<span className="size-3 shrink-0 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
						<span className="flex-1 font-semibold">{p.label}</span>
						<span className="text-xs text-muted-foreground">{Math.round((p.value / (total || 1)) * 100)}%</span>
						<b>{num(p.value)}</b>
						<CaretRightIcon size={12} className="text-muted-foreground" />
					</button>
				))}
			</div>
		</div>
	);
}

export default function Summary({ s, open }: { s: Store; open: (d: Draft, hint?: string) => void }) {
	const now = TODAY.slice(0, 7);
	const months = s.months.filter((m) => m <= now);
	const [month, setMonthRaw] = useState(now);
	const [weeksBack, setWeeksBack] = useState(0);
	const [view, setView] = useState<View>("daily");
	const [menu, setMenu] = useState(false);
	const [drill, setDrill] = useState<{ group?: string; cat?: string }>({});
	const [touch, setTouch] = useState(0);
	const [sel, setSel] = useState<string>();
	const [planning, setPlanning] = useState(false);
	const [picked, setPicked] = useState<string>(); // a day tapped in the week chart shows its numbers
	const setMonth = (m: string) => { setMonthRaw(m); setWeeksBack(0); setDrill({}); setSel(undefined); setPicked(undefined); };

	const isNow = month === now;
	const mi = months.indexOf(month);
	const days = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate();
	const dom = isNow ? +TODAY.slice(8) : days;
	const date = (n: number) => `${month}-${String(n).padStart(2, "0")}`;
	const sum = monthSummary(s.book, month, TODAY);
	const ideal = Math.round((sum.spendingMoney * dom) / days);
	const pace = sum.spent / (ideal || 1);
	const [status, tone] = pace <= 1 ? ["Aman", "text-white"] : pace <= 1.1 ? ["Hati-hati", "text-[#FFD166]"] : ["Boros", "text-[#FF8A80]"];
	const perDay = Array.from({ length: dom }, (_, i) => dayResult(s.book, date(i + 1)));

	// week: Monday to Sunday, any week back to the first month we have
	const first = `${months[0]}-01`;
	const start = addDays(monday(isNow ? TODAY : date(days)), -7 * weeksBack);
	const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
	const weekData = week.map((d) => (d <= TODAY && d >= first ? dayResult(s.book, d) : undefined));
	const weekMax = Math.max(...weekData.map((r) => Math.max(r?.spent ?? 0, r?.limit ?? 0)), 1);
	const prevWeek = start > monday(first) ? () => { setWeeksBack(weeksBack + 1); setPicked(undefined); } : undefined;
	const nextWeek = weeksBack > 0 ? () => { setWeeksBack(weeksBack - 1); setPicked(undefined); } : undefined;
	const pickedData = picked ? weekData[week.indexOf(picked)] : undefined;

	// month so far, the even Target to the end, and where the current pace ends
	let run = 0;
	const cumulative = perDay.map((r) => (run += r.spent));
	const todayNow = perDay[dom - 1];
	const proj = projection(sum.spent, isNow ? todayNow.spent : 0, sum.spendingMoney, dom, days);
	const W = 320, H = 130;
	const top = Math.max(sum.spendingMoney, isNow ? proj.end : 0, sum.spent, 1) * 1.04;
	const x = (d: number) => (d / days) * W;
	const y = (v: number) => H - (v / top) * H;
	const canProject = isNow && dom >= 3 && dom < days; // too few days make a wild guess
	const over = canProject && proj.outDay !== null;

	// daily categories vs last month
	const lastMonth = mi > 0 ? months[mi - 1] : "";
	const sumOf = (m: string, id: string) => s.entries.filter((e) => e.month === m && e.kind === "expense" && !e.personal && !e.unexplained && e.item === id).reduce((t, e) => t + e.amount, 0);
	const byCat = s.categories
		.filter((c) => c.type === "daily")
		.map((c) => ({ c, now: sumOf(month, c.id), last: lastMonth ? sumOf(lastMonth, c.id) : 0 }))
		.filter((r) => r.now || r.last)
		.sort((a, b) => b.now - a.now);
	const catMax = Math.max(...byCat.map((r) => Math.max(r.now, r.last)), 1);
	const lines = fixedLines(s.book, month, TODAY).filter((l) => l.planned || l.paid);
	// Dana Tahunan: set aside this month against the advice, every fund even with nothing set aside
	const funds = fundLines(s.book, month).map((l) => ({ ...l, f: s.fund(l.fund)! })).filter((l) => l.f);
	const setAside = funds.reduce((t, l) => t + l.allocated, 0);

	// where all of this month's spending went, group first, then category, then the entries
	const spending = s.entries.filter((e) => e.month === month && e.kind !== "income" && !e.unexplained && s.category(e.item));
	const pick = (keyOf: (e: (typeof spending)[number]) => string, labelOf: (k: string) => string, list: typeof spending): Part[] => {
		const m = new Map<string, number>();
		list.forEach((e) => m.set(keyOf(e), (m.get(keyOf(e)) ?? 0) + e.amount));
		return [...m].map(([key, value]) => ({ key, label: labelOf(key), value })).sort((a, b) => b.value - a.value);
	};
	const inGroup = drill.group ? spending.filter((e) => s.category(e.item)?.group === drill.group) : spending;
	const inCat = drill.cat ? inGroup.filter((e) => e.item === drill.cat) : inGroup;
	const parts = drill.group ? pick((e) => e.item ?? "", (k) => s.category(k)?.name ?? k, inGroup) : pick((e) => s.category(e.item)?.group ?? "", (k) => k, spending);
	const donutTotal = (drill.group ? inGroup : spending).reduce((t, e) => t + e.amount, 0);

	return (
		<>
			<Pass
				title="Kondisi keuangan"
				right={<Stepper what="Bulan" text={shortMonth(month).toUpperCase()} prev={mi > 0 ? () => setMonth(months[mi - 1]) : undefined} next={mi < months.length - 1 ? () => setMonth(addMonths(month, 1)) : undefined} />}
				value={status}
				valueClass={tone}
				note={`Belanja harian ${Math.abs(Math.round((pace - 1) * 100))}% ${pace <= 1 ? "di bawah" : "di atas"} Target hingga tanggal ${dom}${isNow ? "" : " (bulan selesai)"}`}
				segs={[["Terpakai", num(sum.spent), pace > 1.1], ["Target", num(ideal)], [sum.left < 0 ? "Pinjam" : "Sisa", num(Math.abs(sum.left)), sum.left < 0]]}
			/>

			<Chart
				title={weeksBack === 0 && isNow ? "Minggu ini" : `${dayMonth(week[0])} – ${dayMonth(week[6])}`}
				aside={<><Arrow dir="l" label="Minggu sebelumnya" onClick={prevWeek} /><Arrow dir="r" label="Minggu berikutnya" onClick={nextWeek} /></>}
				legend={<><Key color="var(--primary)">Terpakai</Key><Key color="var(--destructive)">Lebih</Key><Key color="var(--muted-foreground)" dashed>Limit hari itu</Key></>}
			>
				<div className="flex h-36 touch-pan-y items-end gap-2" onTouchStart={(e) => setTouch(e.touches[0].clientX)} onTouchEnd={(e) => { const dx = e.changedTouches[0].clientX - touch; if (dx > 50) prevWeek?.(); else if (dx < -50) nextWeek?.(); }}>
					{week.map((d, i) => {
						const r = weekData[i];
						return (
							<button key={d} type="button" disabled={!r} aria-pressed={picked === d} aria-label={`${DAYS[i]} ${dayMonth(d)}`} onClick={() => setPicked(picked === d ? undefined : d)} className={`flex h-full flex-1 flex-col items-center justify-end gap-1 rounded-md ${picked === d ? "bg-muted" : ""}`}>
								<div className="relative w-full flex-1">
									{r && <div className={`absolute inset-x-1 bottom-0 rounded-t-md ${r.left < 0 ? "bg-destructive" : "bg-primary"}`} style={{ height: `${(r.spent / weekMax) * 100}%` }} />}
									{r && <div className="absolute inset-x-0 border-t-2 border-dashed border-muted-foreground" style={{ bottom: `${(r.limit / weekMax) * 100}%` }} />}
									{!r && <div className="absolute inset-x-1 bottom-0 h-1 rounded bg-border" />}
								</div>
								<span className={`text-[10px] font-bold ${d === TODAY ? "text-foreground" : "text-muted-foreground"}`}>{DAYS[i]}</span>
								<span className="-mt-1 text-[9px] text-muted-foreground">{+d.slice(8)}</span>
							</button>
						);
					})}
				</div>
				{pickedData && (
					<p className="mt-2 rounded-xl bg-muted px-3 py-2 text-[13px]">
						<b>{DAYS[week.indexOf(picked!)]} {dayMonth(picked!)}</b> · Limit {num(pickedData.limit)} · Terpakai {num(pickedData.spent)} ·{" "}
						<b className={pickedData.left < 0 ? "text-destructive" : "text-good"}>{pickedData.left < 0 ? `Lebih ${num(-pickedData.left)}` : `Sisa ${num(pickedData.left)}`}</b>
					</p>
				)}
			</Chart>

			<Chart title={isNow ? "Proyeksi Bulan Ini" : `Pemakaian ${shortMonth(month)}`} aside={`hari ${dom} dari ${days}`} legend={<><Key color="var(--primary)">Terpakai</Key><Key color="var(--muted-foreground)" dashed>Target (dibagi rata)</Key>{canProject && <Key color={over ? "var(--destructive)" : "var(--good)"} dashed>Proyeksi</Key>}{over && <Key color="var(--primary)">Solusi</Key>}</>}>
				<svg viewBox={`-2 -16 ${W + 4} ${H + 34}`} className="w-full" role="img" aria-label={`Terpakai ${idr(sum.spent)} dari Uang Harian ${idr(sum.spendingMoney)}`}>
					<line x1={0} y1={H} x2={W} y2={H} stroke="var(--border)" />
					<line x1={0} y1={y(sum.spendingMoney)} x2={W} y2={y(sum.spendingMoney)} stroke="var(--border)" />
					<line x1={0} y1={H} x2={W} y2={y(sum.spendingMoney)} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1.5} />
					<polygon points={`0,${H} ${cumulative.map((v, i) => `${x(i + 1)},${y(v)}`).join(" ")} ${x(dom)},${H}`} fill="var(--primary)" opacity={0.08} />
					<polyline points={`0,${H} ${cumulative.map((v, i) => `${x(i + 1)},${y(v)}`).join(" ")}`} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinejoin="round" />
					{over && sum.spendingMoney > sum.spent && <line x1={x(dom)} y1={y(sum.spent)} x2={W} y2={y(sum.spendingMoney)} stroke="var(--primary)" strokeWidth={2} />}
					{canProject && <line x1={x(dom)} y1={y(sum.spent)} x2={W} y2={y(proj.end)} stroke={over ? "var(--destructive)" : "var(--good)"} strokeWidth={2} strokeDasharray="2 4" strokeLinecap="round" />}
					<circle cx={x(dom)} cy={y(sum.spent)} r={4.5} fill="var(--primary)" />
					<text x={Math.min(x(dom) + 8, W - 30)} y={y(sum.spent) + 16} fontSize={11} fontWeight={700} fill="var(--foreground)">{short(sum.spent)}</text>
					{canProject && <text x={W} y={y(proj.end) - 6} fontSize={10} fontWeight={700} fill={over ? "var(--destructive)" : "var(--good)"} textAnchor="end">{short(proj.end)}</text>}
					<text x={0} y={y(sum.spendingMoney) - 4} fontSize={10} fontWeight={600} fill="var(--muted-foreground)">Uang Harian {short(sum.spendingMoney)}</text>
					<text x={0} y={H + 16} fontSize={10} fill="var(--muted-foreground)">1</text>
					<text x={W} y={H + 16} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">{days}</text>
				</svg>
				<p className={`mt-1 rounded-xl px-3 py-2 text-[13px] font-semibold ${!canProject ? "bg-muted" : over ? "bg-destructive-soft text-destructive" : "bg-good-soft text-good"}`}>
					{!canProject
						? isNow && dom < 3 ? "Belum cukup data untuk memperkirakan." : `Terpakai ${short(sum.spent)} dari ${short(sum.spendingMoney)}.`
						: over
							? proj.outDay! <= dom && sum.spent > sum.spendingMoney ? `Sudah habis · pinjam ${short(sum.spent - sum.spendingMoney)} dari bulan depan` : `Habis tgl ${proj.outDay} · lebih ${short(proj.end - sum.spendingMoney)}`
							: `Aman · sisa sekitar ${short(sum.spendingMoney - proj.end)}`}
					{over && <span className="mt-0.5 block text-foreground">{sum.spendingMoney <= sum.spent ? "Solusi: tahan belanja harian, sisanya pinjam dari bulan depan" : todayNow.left >= 0 ? `Solusi: maks ${short(todayNow.limit)} per hari mulai hari ini` : `Hari ini sudah lebih ${short(-todayNow.left)}. Solusi: maks ${short((sum.spendingMoney - sum.spent) / (days - dom))} per hari mulai besok`}</span>}
				</p>
			</Chart>

			{isNow && dom < days && <button className={`${button} w-full`} onClick={() => setPlanning(true)}>Rencana belanja</button>}
			{planning && <PlanAhead s={s} onClose={() => setPlanning(false)} />}

			<Chart title="Pemakaian ke mana" aside={shortMonth(month)}>
				<div className="mb-2 flex flex-wrap items-center gap-1.5 text-xs font-bold">
					<Chip on={!drill.group} onClick={() => { setDrill({}); setSel(undefined); }}>Semua</Chip>
					{drill.group && <Chip on={!drill.cat} onClick={() => { setDrill({ group: drill.group }); setSel(undefined); }}>{drill.group}</Chip>}
					{drill.cat && <Chip on onClick={() => undefined}>{s.category(drill.cat)?.name}</Chip>}
				</div>
				{!spending.length && <p className="py-3 text-sm text-muted-foreground">Belum ada pengeluaran bulan ini.</p>}
				{!!spending.length && !drill.cat && <Donut parts={parts} total={donutTotal} sel={sel} onSel={setSel} onPick={(key) => { setSel(undefined); setDrill(drill.group ? { group: drill.group, cat: key } : { group: key }); }} />}
				{drill.cat && inCat.sort((a, b) => b.date.localeCompare(a.date)).map((e) => <EntryRow key={e.id} e={e} s={s} onOpen={() => open(e)} />)}
			</Chart>

			<Chart
				title={
					// the title is the switch (client chose mockup E): three views crowd a button group
					<div className="relative">
						<div className={`text-muted-foreground ${caps}`}>Per kategori</div>
						<button type="button" aria-haspopup="menu" aria-expanded={menu} className="flex items-center gap-1 text-lg font-extrabold" onClick={() => setMenu(!menu)}>{VIEWS[view]}<CaretDownIcon size={16} weight="bold" /></button>
						{menu && (
							<div role="menu" className="absolute top-full left-0 z-10 mt-1 w-52 rounded-xl border border-border bg-card p-1 shadow-lg">
								{(Object.keys(VIEWS) as View[]).map((v) => (
									<button key={v} type="button" role="menuitemradio" aria-checked={v === view} className="flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-semibold hover:bg-muted" onClick={() => { setView(v); setMenu(false); }}>
										{VIEWS[v]}{v === view && <CheckIcon size={16} weight="bold" />}
									</button>
								))}
							</div>
						)}
					</div>
				}
				aside={shortMonth(month)}
				legend={view === "daily" ? <><Key color="var(--primary)">{shortMonth(month)}</Key>{lastMonth && <Key color="var(--input)">{shortMonth(lastMonth)}</Key>}</> : view === "fixed" ? <><Key color="var(--primary)">Terbayar</Key><Key color="var(--input)">Rencana</Key></> : <><Key color="var(--primary)">Disisihkan</Key><Key color="var(--input)">Saran</Key></>}
			>
				{view === "funds" ? (
					<div className="space-y-2.5">
						<div className="flex justify-between rounded-xl bg-muted px-3 py-2 text-[13px]"><span className="font-semibold">Disisihkan bulan ini</span><b>{num(setAside)}</b></div>
						{!funds.length && <p className="text-sm text-muted-foreground">Belum ada Dana Tahunan.</p>}
						{funds.map((l) => (
							<div key={l.fund}>
								<div className="flex justify-between text-[13px]">
									<span className="font-semibold">{l.f.name}</span>
									<span className="flex items-center gap-1">{l.done && <CheckCircleIcon size={16} weight="fill" className="text-good" aria-label="Sesuai saran" />}<b>{num(l.allocated)}</b>{l.advice > 0 && <> / {num(l.advice)}</>}</span>
								</div>
								<div className="mt-1"><Bar part={l.allocated / (l.advice || 1)} /></div>
								<p className="mt-0.5 text-xs text-muted-foreground">terkumpul {num(fundCollected(s.book, l.f, addMonths(month, 1)))}{l.f.due ? ` dari ${num(l.f.target)} · bayar ${shortMonth(l.f.due.slice(0, 7))}` : ""}</p>
							</div>
						))}
						<p className="text-xs text-muted-foreground">Dana Tahunan tidak mengurangi Uang Harian: uangnya dari Nabung.</p>
					</div>
				) : view === "daily" ? (
					<div className="space-y-2.5">
						<div className="flex justify-between rounded-xl bg-muted px-3 py-2 text-[13px]"><span className="font-semibold">Rencana Uang Harian</span><span><b>{num(sum.spent)}</b> dari {num(sum.spendingMoney)}</span></div>
						{byCat.map(({ c, now: v, last }) => (
							<div key={c.id}>
								<div className="flex justify-between text-[13px]">
									<span className="font-semibold">{c.name}</span>
									<span><b>{num(v)}</b>{lastMonth && <span className={`ml-1.5 text-xs ${v > last ? "text-destructive" : "text-muted-foreground"}`}>{v > last ? "▲" : "▼"} {num(Math.abs(v - last))}</span>}</span>
								</div>
								<div className="relative mt-1 h-2 rounded-full bg-[#EDF0F4]">
									<div className="absolute inset-y-0 left-0 rounded-full bg-input" style={{ width: `${(last / catMax) * 100}%` }} />
									<div className="grow-x absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(v / catMax) * 100}%` }} />
								</div>
							</div>
						))}
						{!lastMonth && <p className="text-xs text-muted-foreground">Belum ada bulan sebelumnya untuk dibandingkan.</p>}
					</div>
				) : (
					<div className="space-y-2.5">
						{lines.map((l) => (
							<div key={l.item}>
								<div className="flex justify-between text-[13px]">
									<span className="font-semibold">{s.category(l.item)?.name}</span>
									<span className="flex items-center gap-1">
										{isDone(l) && <CheckCircleIcon size={16} weight="fill" className="text-good" aria-label="Selesai" />}
										<b>{num(l.paid)}</b>{!(isDone(l) && l.paid === l.planned) && <> / {num(l.planned)}</>}
										<span className={`ml-1 text-xs font-bold ${l.paid > l.planned ? "text-destructive" : l.paid < l.planned && l.completed ? "text-good" : "text-muted-foreground"}`}>{l.paid > l.planned ? `Lebih ${num(l.paid - l.planned)}` : l.paid < l.planned && l.completed ? `Hemat ${num(l.planned - l.paid)}` : ""}</span>
									</span>
								</div>
								<div className="mt-1"><Bar part={l.paid / (l.planned || 1)} tone={l.paid > l.planned ? "red" : "ink"} /></div>
							</div>
						))}
					</div>
				)}
			</Chart>

		</>
	);
}
