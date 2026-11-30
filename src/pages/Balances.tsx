import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import { button, card, Hero, label, Money } from "../components/bits";
import { balance } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Draft, type Store } from "../lib/store";

export default function Balances({ s, open }: { s: Store; open: (d: Draft) => void }) {
	const tracked = s.accounts.map((a) => ({ ...a, now: balance(s.entries, a.id, a.starting) }));
	return (
		<>
			<Hero title="Total Saldo" value={idr(tracked.reduce((t, a) => t + a.now, 0))} />
			{tracked.map((a) => {
				const check = s.checks[a.id];
				const gap = check ? check.actual - a.now : 0; // negative = spending not entered yet
				const amount = Math.abs(gap);
				return (
					<section key={a.id} className={`${card} space-y-3`}>
						<div className="flex items-baseline justify-between gap-3">
							<h2 className="font-semibold">{a.name}</h2>
							<b className="text-lg tabular-nums">{idr(a.now)}</b>
						</div>
						<div>
							<label className={label} htmlFor={"bal-" + a.id}>Saldo di aplikasi bank</label>
							<Money id={"bal-" + a.id} value={check?.actual ?? 0} onChange={(actual) => s.set({ checks: { ...s.checks, [a.id]: { actual, date: TODAY } } })} />
						</div>
						{!check ? (
							<p className="text-xs text-muted-foreground">Belum dicek</p>
						) : gap === 0 ? (
							<p className="flex items-center gap-1.5 text-sm text-emerald-700"><CheckCircleIcon weight="fill" /> Cocok, dicek {niceDate(check.date)}</p>
						) : (
							<>
								<p className="flex items-center gap-1.5 rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-800"><WarningCircleIcon weight="fill" /> Selisih {gap < 0 ? "−" : "+"}{idr(amount)}</p>
								<div className="flex gap-2">
									{gap < 0 ? (
										<button className={`${button} flex-1`} onClick={() => open(s.draft({ amount, account: a.id, note: "Selisih saldo" }))}>Catat pengeluaran</button>
									) : (
										<>
											<button className={`${button} flex-1`} onClick={() => open(s.draft({ kind: "income", amount, account: a.id, personal: true, note: "Bantuan Uang Pribadi" }))}>Dari Uang Pribadi</button>
											<button className={`${button} flex-1`} onClick={() => open(s.draft({ kind: "income", amount, account: a.id }))}>Pemasukan lain</button>
										</>
									)}
								</div>
							</>
						)}
					</section>
				);
			})}
			<button className={`${button} w-full`} onClick={() => open(s.draft({ kind: "transfer" }))}>Pindah Buku</button>
		</>
	);
}
