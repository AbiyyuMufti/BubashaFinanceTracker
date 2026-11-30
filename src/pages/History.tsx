import { useState } from "react";
import { card, EntryRow, Hero, HeroStats, Seg } from "../components/bits";
import { ACCOUNTS, idr, niceDate, sumExpenses, type Store } from "../lib/finance";

const FILTERS = ["All", ...ACCOUNTS] as const;

export default function History({ s }: { s: Store }) {
	const [filter, setFilter] = useState<(typeof FILTERS)[number]>("All");
	const list = s.sorted.filter((e) => filter === "All" || e.account === filter);
	const period = list.filter((e) => e.date >= s.periodStart);
	const spent = sumExpenses(period);
	const days = new Set(period.filter((e) => e.kind === "expense").map((e) => e.date)).size;

	return (
		<>
			<Hero title="Spent this pay period" value={idr(spent)}>
				<HeroStats
					items={[
						["Average per spending day", idr(days ? spent / days : 0)],
						["Entries", String(period.length)],
					]}
				/>
			</Hero>

			<Seg value={filter} options={FILTERS} onChange={setFilter} />

			<section className={card}>
				{!list.length && <p className="text-sm text-muted-foreground">No entries yet.</p>}
				{list.map((e, i) => (
					<div key={e.id}>
						{e.date !== list[i - 1]?.date && (
							<div className={`mb-1 flex justify-between text-xs font-medium text-muted-foreground ${i ? "mt-4 border-t border-border/60 pt-4" : ""}`}>
								<span>{e.date === s.today ? "Today" : niceDate(e.date)}</span>
								<span className="tabular-nums">{idr(sumExpenses(list.filter((x) => x.date === e.date)))} spent</span>
							</div>
						)}
						<EntryRow e={e} onDelete={() => s.removeEntry(e.id)} />
					</div>
				))}
			</section>
		</>
	);
}
