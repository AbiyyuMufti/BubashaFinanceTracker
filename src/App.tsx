// PROTOTYPE shell: header, current page, bottom tab bar. Design rules live in docs/DESIGN.md.
import "@fontsource-variable/inter";
import { ClockCounterClockwiseIcon, GearSixIcon, HouseIcon, WalletIcon } from "@phosphor-icons/react";
import { card, field, label, Money } from "./components/bits";
import { niceDate, useStore, type Tab } from "./lib/finance";
import Balances from "./pages/Balances";
import History from "./pages/History";
import Today from "./pages/Today";

const TABS = [
	["today", "Today", HouseIcon],
	["history", "History", ClockCounterClockwiseIcon],
	["balances", "Balances", WalletIcon],
	["settings", "Settings", GearSixIcon],
] as const satisfies readonly (readonly [Tab, string, unknown])[];

export default function App() {
	const s = useStore();
	return (
		<div className="min-h-screen bg-muted text-foreground" style={{ fontFamily: "'Inter Variable', system-ui, sans-serif" }}>
			<main className="mx-auto max-w-md space-y-4 px-4 pt-6 pb-28">
				<header className="flex items-baseline justify-between px-1">
					<h1 className="text-lg font-semibold tracking-tight">{TABS.find((t) => t[0] === s.tab)?.[1]}</h1>
					<span className="text-sm text-muted-foreground">{niceDate(s.today)}</span>
				</header>

				{s.tab === "today" && <Today s={s} />}
				{s.tab === "history" && <History s={s} />}
				{s.tab === "balances" && <Balances s={s} />}
				{s.tab === "settings" && (
					<section className={card}>
						<div className="grid grid-cols-2 gap-3">
							<div>
								<label className={label} htmlFor="budget">Budget this period</label>
								<Money id="budget" value={s.budget} onChange={s.setBudget} />
							</div>
							<div>
								<label className={label} htmlFor="payday">Payday (day of month)</label>
								<input id="payday" type="number" min={1} max={28} className={field} value={s.payday} onChange={(e) => s.setPayday(Math.min(28, Math.max(1, +e.target.value)))} />
							</div>
						</div>
						<p className="mt-3 text-xs text-muted-foreground">Budget is what's left of your payroll after fixed needs are set aside.</p>
					</section>
				)}
			</main>

			<nav className="fixed inset-x-0 bottom-0 border-t border-border/60 bg-card/90 pb-[env(safe-area-inset-bottom)] backdrop-blur">
				<div className="mx-auto flex max-w-md">
					{TABS.map(([id, name, Icon]) => (
						<button
							key={id}
							aria-current={s.tab === id ? "page" : undefined}
							onClick={() => s.setTab(id)}
							className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${s.tab === id ? "text-primary" : "text-muted-foreground"}`}
						>
							<Icon size={22} weight={s.tab === id ? "fill" : "regular"} />
							{name}
						</button>
					))}
				</div>
			</nav>
		</div>
	);
}
