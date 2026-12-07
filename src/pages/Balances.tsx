import { useState } from "react";
import { ArrowsLeftRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import { ago, button, caps, card, daysAgo, label, Money, Pass, primary, Sheet } from "../components/bits";
import { checkGap } from "../lib/budget";
import { idr } from "../lib/finance";
import { TODAY, type Account, type Draft, type Store } from "../lib/store";

export default function Balances({ s, open }: { s: Store; open: (d: Draft, hint?: string) => void }) {
	const [adjusting, setAdjusting] = useState<Account | null>(null);
	const [actual, setActual] = useState(0);
	const total = s.accounts.reduce((t, a) => t + s.balanceOf(a), 0);
	const gap = adjusting ? checkGap(s.entries, adjusting.starting, { account: adjusting.id, date: TODAY, actual }) : 0;

	return (
		<>
			<Pass title="Total saldo" right={<span>{+TODAY.slice(8)}/{+TODAY.slice(5, 7)}</span>} value={idr(total)} note="Dihitung dari transaksi" />

			{s.accounts.map((a) => {
				const check = s.checks[a.id];
				const open1 = s.gaps.find((g) => g.account === a.id);
				const stale = !check || daysAgo(check.date) >= 5;
				const old = open1 && daysAgo(open1.date) >= 3;
				return (
					<section key={a.id} className="overflow-hidden rounded-[14px] bg-card shadow-[0_1px_2px_rgb(15_23_42/0.06)]">
						<div className="flex items-baseline justify-between px-4 py-3">
							<span className={`${caps} text-muted-foreground`}>{a.name}</span>
							<b className="text-xl font-extrabold">{idr(s.balanceOf(a))}</b>
						</div>
						<div className={`flex items-center justify-between gap-2 border-t-2 border-dashed px-4 py-2.5 ${open1 ? (old ? "border-destructive/30 bg-destructive-soft" : "border-[#F3D27A] bg-amber-soft") : stale ? "border-[#F3D27A] bg-amber-soft" : "border-border"}`}>
							{open1 ? (
								<>
									<span className={`text-xs font-semibold ${old ? "text-destructive" : "text-amber-ink"}`}>
										Selisih {open1.kind === "expense" ? "−" : "+"}{idr(open1.amount)} belum dicatat
										<span className="block font-normal">sejak {ago(open1.date)}</span>
									</span>
									<button className={`${primary} min-h-9 px-3.5 text-xs`} onClick={() => open(s.draft({ kind: open1.kind, amount: open1.amount, account: a.id }), `Selisih ${a.name} ${idr(open1.amount)}. Pilih kategorinya.`)}>Catat</button>
								</>
							) : check?.date === TODAY && !stale ? (
								<span className="flex items-center gap-1.5 text-xs font-bold"><CheckCircleIcon size={18} weight="fill" className="text-good" />Catatan sesuai hari ini</span>
							) : (
								<>
									<span className={`text-xs font-semibold ${stale ? "text-amber-ink" : "text-muted-foreground"}`}>{check ? `Terakhir dicocokkan ${ago(check.date)}` : "Belum pernah dicocokkan"}</span>
									<span className="flex gap-1.5">
										<button className={`${button} min-h-9 px-3.5 text-xs`} onClick={() => { setActual(0); setAdjusting(a); }}>Sesuaikan</button>
										<button className={`${stale ? primary : button} min-h-9 px-3.5 text-xs`} onClick={() => s.check(a, s.balanceOf(a))}>Sesuai</button>
									</span>
								</>
							)}
						</div>
					</section>
				);
			})}

			<button className={`${button} w-full`} onClick={() => open(s.draft({ kind: "transfer" }))}><ArrowsLeftRightIcon size={18} />Pindah Buku</button>
			<p className="px-2 text-center text-xs text-muted-foreground"><b>Sesuai</b>: saldo di aplikasi bank sama dengan di sini. <b>Sesuaikan</b>: beda, ketik saldo dari aplikasi bank.</p>

			{adjusting && (
				<Sheet title={`Sesuaikan ${adjusting.name}`} onClose={() => setAdjusting(null)}>
					<div className={`${card} space-y-3 py-4`}>
						<div><label className={label} htmlFor="bank">Saldo di aplikasi bank</label><Money id="bank" className="py-3 text-2xl font-bold" value={actual} onChange={setActual} /></div>
						<div className="flex justify-between text-sm"><span>Di Bubasha</span><b>{idr(actual - gap)}</b></div>
						{actual > 0 && (
							<div className={`flex justify-between rounded-xl px-3 py-2 text-sm font-bold ${gap === 0 ? "bg-good-soft text-good" : "bg-amber-soft text-amber-ink"}`}>
								<span>{gap === 0 ? "Sama" : gap < 0 ? "Uang keluar belum dicatat" : "Uang masuk belum dicatat"}</span>
								<span>{gap === 0 ? "✓" : `${gap < 0 ? "−" : "+"}${idr(Math.abs(gap))}`}</span>
							</div>
						)}
					</div>
					{gap !== 0 && actual > 0 && <p className="text-xs text-muted-foreground">Selisihnya muncul paling atas di Hari Ini dan Riwayat sampai kamu catat transaksinya. {gap < 0 && "Sementara itu Uang Harian sudah dikurangi, supaya limit hari ini jujur."}</p>}
					<button className={`${primary} w-full`} disabled={!actual} onClick={() => { s.check(adjusting, actual); setAdjusting(null); }}>Simpan</button>
				</Sheet>
			)}
		</>
	);
}
