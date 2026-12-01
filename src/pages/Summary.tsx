// Ringkasan: designed now, built for real after version 1 (docs/BACKLOG.md). Charts are plain SVG, no library.
import type { ReactNode } from "react";
import { card, caps, num, Pass } from "../components/bits";
import { balance, dayResult, monthSummary } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Store } from "../lib/store";

// shortcut: last month is invented until there is a real November; replace with monthSummary of the previous month
const LAST_MONTH: Record<string, number> = { makan: 520_000, belanja: 610_000, rumah: 150_000, jajan: 240_000, diluar: 310_000, jalan: 200_000, lain: 0 };

const date = (n: number) => `${TODAY.slice(0, 8)}${String(n).padStart(2, "0")}`;
const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString("id-ID", { maximumFractionDigits: 1 })} jt` : `${Math.round(n / 1e3)} rb`);

function Chart({ title, aside, children, legend }: { title: string; aside?: string; children: ReactNode; legend?: ReactNode }) {
	return (
		<section className={`${card} py-3.5`}>
			<div className="mb-2 flex items-baseline justify-between">
				<h2 className="font-bold">{title}</h2>
				{aside && <span className="text-xs font-semibold text-muted-foreground">{aside}</span>}
			</div>
			{children}
			{legend && <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-muted-foreground">{legend}</div>}
		</section>
	);
}
const Key = ({ color, dashed, children }: { color: string; dashed?: boolean; children: ReactNode }) => (
	<span className="flex items-center gap-1.5"><span className={`w-3.5 ${dashed ? "border-t-2 border-dashed" : "h-2 rounded-sm"}`} style={dashed ? { borderColor: color } : { background: color }} />{children}</span>
);

export default function Summary({ s }: { s: Store }) {
	const month = TODAY.slice(0, 7);
	const dom = +TODAY.slice(8);
	const days = new Date(+month.slice(0, 4), +month.slice(5), 0).getDate();
	const sum = monthSummary(s.book, month, TODAY);
	const ideal = Math.round((sum.spendingMoney * dom) / days);
	const pace = sum.spent / (ideal || 1);
	const [status, tone] = pace <= 1 ? ["Aman", "text-white"] : pace <= 1.1 ? ["Hati-hati", "text-[#FFD166]"] : ["Boros", "text-[#FF8A80]"];
	const perDay = Array.from({ length: dom }, (_, i) => dayResult(s.book, date(i + 1)));

	// this week, Monday to Sunday
	const monday = dom - ((new Date(TODAY + "T00:00").getDay() + 6) % 7);
	const week = Array.from({ length: 7 }, (_, i) => monday + i);
	const weekMax = Math.max(...week.map((d) => Math.max(perDay[d - 1]?.spent ?? 0, perDay[d - 1]?.limit ?? 0)), 1);

	// month so far against an even pace
	let run = 0;
	const cumulative = perDay.map((r) => (run += r.spent));
	const W = 320, H = 130;
	const x = (d: number) => (d / days) * W;
	const y = (v: number) => H - (v / (sum.spendingMoney || 1)) * H;

	// daily categories this month
	const daily = s.categories.filter((c) => c.type === "daily");
	const byCat = daily
		.map((c) => ({ c, now: s.entries.filter((e) => e.month === month && e.kind === "expense" && !e.personal && e.item === c.id).reduce((t, e) => t + e.amount, 0), last: LAST_MONTH[c.id] ?? 0 }))
		.filter((r) => r.now || r.last)
		.sort((a, b) => b.now - a.now);
	const catMax = Math.max(...byCat.map((r) => Math.max(r.now, r.last)), 1);

	// total balance at the end of each day
	const totals = Array.from({ length: dom }, (_, i) => s.accounts.reduce((t, a) => t + balance(s.entries.filter((e) => e.date <= date(i + 1)), a.id, a.starting), 0));
	const bMin = Math.min(...totals), bMax = Math.max(...totals);
	const by = (v: number) => 90 - ((v - bMin) / (bMax - bMin || 1)) * 80;

	return (
		<>
			<Pass
				title="Kondisi keuangan"
				right={<span>{new Date(TODAY + "T00:00").toLocaleDateString("id-ID", { month: "short", year: "numeric" }).toUpperCase()}</span>}
				value={status}
				valueClass={tone}
				note={`Belanja harian ${Math.abs(Math.round((pace - 1) * 100))}% ${pace <= 1 ? "di bawah" : "di atas"} laju rata hingga tanggal ${dom}`}
				segs={[["Terpakai", num(sum.spent), pace > 1.1], ["Laju rata", num(ideal)], ["Sisa", num(sum.left), sum.left < 0]]}
			/>

			<Chart title="Minggu ini" aside={`limit vs terpakai`} legend={<><Key color="var(--primary)">Terpakai</Key><Key color="var(--destructive)">Lebih</Key><Key color="var(--muted-foreground)" dashed>Limit hari itu</Key></>}>
				<div className="flex h-36 items-end gap-2">
					{week.map((d) => {
						const r = d <= dom ? perDay[d - 1] : undefined;
						const outside = d < 1 || d > days;
						return (
							<div key={d} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
								<div className="relative w-full flex-1">
									{r && <div className={`absolute inset-x-1 bottom-0 rounded-t-md ${r.left < 0 ? "bg-destructive" : "bg-primary"}`} style={{ height: `${(r.spent / weekMax) * 100}%`}} />}
									{r && <div className="absolute inset-x-0 border-t-2 border-dashed border-muted-foreground" style={{ bottom: `${(r.limit / weekMax) * 100}%` }} />}
									{!r && !outside && <div className="absolute inset-x-1 bottom-0 h-1 rounded bg-border" />}
								</div>
								<span className={`text-[10px] font-bold ${d === dom ? "text-foreground" : "text-muted-foreground"}`}>
									{["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"][week.indexOf(d)]}
								</span>
							</div>
						);
					})}
				</div>
			</Chart>

			<Chart title="Bulan ini" aside={`hari ${dom} dari ${days}`} legend={<><Key color="var(--primary)">Terpakai</Key><Key color="var(--muted-foreground)" dashed>Laju rata</Key></>}>
				<svg viewBox={`-2 -6 ${W + 4} ${H + 24}`} className="w-full" role="img" aria-label={`Terpakai ${idr(sum.spent)} dari Uang Harian ${idr(sum.spendingMoney)}`}>
					<line x1={0} y1={H} x2={W} y2={H} stroke="var(--border)" />
					<line x1={0} y1={H} x2={W} y2={0} stroke="var(--muted-foreground)" strokeDasharray="4 4" strokeWidth={1.5} />
					<polygon points={`0,${H} ${cumulative.map((v, i) => `${x(i + 1)},${y(v)}`).join(" ")} ${x(dom)},${H}`} fill="var(--primary)" opacity={0.08} />
					<polyline points={`0,${H} ${cumulative.map((v, i) => `${x(i + 1)},${y(v)}`).join(" ")}`} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinejoin="round" />
					<circle cx={x(dom)} cy={y(sum.spent)} r={4.5} fill="var(--primary)" />
					<text x={x(dom) + 8} y={y(sum.spent) + 4} fontSize={11} fontWeight={700} fill="var(--foreground)">{short(sum.spent)}</text>
					<text x={W} y={10} fontSize={10} fontWeight={600} fill="var(--muted-foreground)" textAnchor="end">{short(sum.spendingMoney)}</text>
					<text x={0} y={H + 16} fontSize={10} fill="var(--muted-foreground)">1</text>
					<text x={W} y={H + 16} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">{days}</text>
				</svg>
			</Chart>

			<Chart title="Per kategori" aside="bulan ini vs bulan lalu" legend={<><Key color="var(--primary)">Desember</Key><Key color="var(--input)">November (contoh)</Key></>}>
				<div className="space-y-2.5">
					{byCat.map(({ c, now, last }) => (
						<div key={c.id}>
							<div className="flex justify-between text-[13px]">
								<span className="font-semibold">{c.name}</span>
								<span><b>{num(now)}</b>{last > 0 && <span className={`ml-1.5 text-xs ${now > last ? "text-destructive" : "text-muted-foreground"}`}>{now > last ? "▲" : "▼"} {num(Math.abs(now - last))}</span>}</span>
							</div>
							<div className="relative mt-1 h-2 rounded-full bg-[#EDF0F4]">
								<div className="absolute inset-y-0 left-0 rounded-full bg-input" style={{ width: `${(last / catMax) * 100}%` }} />
								<div className="grow-x absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: `${(now / catMax) * 100}%` }} />
							</div>
						</div>
					))}
				</div>
			</Chart>

			<Chart title="Tren saldo" aside={`total ${s.accounts.length} rekening`}>
				<svg viewBox={`-2 -4 ${W + 4} 112`} className="w-full" role="img" aria-label={`Saldo total sekarang ${idr(totals.at(-1) ?? 0)}`}>
					<polyline points={totals.map((v, i) => `${(i / Math.max(1, dom - 1)) * W},${by(v)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth={2.5} strokeLinejoin="round" />
					{totals.map((v, i) => <circle key={i} cx={(i / Math.max(1, dom - 1)) * W} cy={by(v)} r={i === dom - 1 ? 4.5 : 2} fill="var(--primary)" />)}
					<text x={0} y={104} fontSize={10} fill="var(--muted-foreground)">1/{+month.slice(5)}</text>
					<text x={W} y={104} fontSize={10} fill="var(--muted-foreground)" textAnchor="end">{dom}/{+month.slice(5)}</text>
					<text x={W} y={by(totals.at(-1) ?? 0) - 10} fontSize={11} fontWeight={700} fill="var(--foreground)" textAnchor="end">{short(totals.at(-1) ?? 0)}</text>
				</svg>
			</Chart>

			<p className={`${caps} px-2 text-center text-muted-foreground`}>Desain · dibangun setelah versi 1</p>
		</>
	);
}
