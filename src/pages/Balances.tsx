import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { Button } from "../components/ui/button";
import { card, Hero, HeroStats, label, Money } from "../components/bits";
import { ACCOUNTS, idr, type Store } from "../lib/finance";

export default function Balances({ s }: { s: Store }) {
	return (
		<>
			<Hero title="Total tracked balance" value={idr(ACCOUNTS.reduce((t, a) => t + s.tracked(a), 0))}>
				<HeroStats items={ACCOUNTS.map((a) => [a, idr(s.tracked(a))])} />
			</Hero>

			{ACCOUNTS.map((a) => {
				const gap = s.actual[a] - s.tracked(a); // negative = spending not entered yet
				return (
					<section key={a} className={card}>
						<div className="flex items-center justify-between">
							<h2 className="font-semibold">{a}</h2>
							{!s.actual[a] ? (
								<span className="text-xs text-muted-foreground">Not checked yet</span>
							) : gap === 0 ? (
								<span className="flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-800">
									<CheckCircleIcon weight="fill" /> All entered
								</span>
							) : (
								<span className="flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-800 tabular-nums">
									<WarningCircleIcon weight="fill" /> {idr(Math.abs(gap))} {gap < 0 ? "spending" : "income"} missing
								</span>
							)}
						</div>
						<div className="mt-1 text-2xl font-semibold tracking-tight tabular-nums">{idr(s.tracked(a))}</div>
						<div className="text-xs text-muted-foreground">Tracked from your entries</div>
						<div className="mt-4 grid grid-cols-2 gap-2">
							<div>
								<label className={label} htmlFor={a + "-open"}>Starting balance</label>
								<Money id={a + "-open"} value={s.opening[a]} onChange={(n) => s.setOpening({ ...s.opening, [a]: n })} />
							</div>
							<div>
								<label className={label} htmlFor={a + "-now"}>Balance in bank app now</label>
								<Money id={a + "-now"} value={s.actual[a]} onChange={(n) => s.setActual({ ...s.actual, [a]: n })} />
							</div>
						</div>
						{!!s.actual[a] && gap !== 0 && (
							<Button
								variant="outline"
								className="mt-3 w-full"
								onClick={() => {
									s.setDraft({ ...s.blank(), amount: Math.abs(gap), kind: gap < 0 ? "expense" : "income", account: a });
									s.setTab("today");
								}}
							>
								Add the missing {idr(Math.abs(gap))}
							</Button>
						)}
					</section>
				);
			})}
		</>
	);
}
