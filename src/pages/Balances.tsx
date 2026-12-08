// Aset: what the household owns. Rekening (balances and checks), Tabungan (Dana Tahunan and free savings), Emas (gold).
import { useState } from "react";
import { ArrowsLeftRightIcon, CaretDownIcon, CaretRightIcon, CheckCircleIcon } from "@phosphor-icons/react";
import { ago, button, caps, card, daysAgo, field, label, Money, num, Pass, primary, Seg, Sheet, shortMonth } from "../components/bits";
import { assetTrend, checkGap, heldLots, type GoldLot } from "../lib/budget";
import { idr, niceDate } from "../lib/finance";
import { TODAY, type Account, type Draft, type Store } from "../lib/store";
import FundCard from "../components/FundCard";
import FundDetail from "./FundDetail";

type View = "rekening" | "tabungan" | "emas";
const grams = (g: number) => `${g.toLocaleString("id-ID", { maximumFractionDigits: 4 })} g`;

export default function Balances({ s, open }: { s: Store; open: (d: Draft, hint?: string) => void }) {
	const [view, setView] = useState<View>("rekening");
	const month = TODAY.slice(0, 7);
	const held = heldLots(s.gold);
	const total = s.accounts.reduce((t, a) => t + s.balanceOf(a), 0) + s.goldValue(held);
	// month ends so far; this month uses today's gold price
	const trend = assetTrend(s.entries, s.accounts, s.gold, s.months.filter((m) => m <= month)).map((p) => (p.month === month ? { ...p, total } : p));
	const views: [View, string][] = [["rekening", "Rekening"], ["tabungan", "Tabungan"], ...(s.goldAccounts.length ? [["emas", "Emas"] as [View, string]] : [])];

	return (
		<>
			{/* shortcut: the change from last month is hidden until it compares like with like (client, 2026-12-08); bring it back from January with gold valued the same way.
			    No label under the number (client, 2026-12-08): "rekening + tabungan + emas" read as counting savings twice */}
			<Pass title="Total Aset" right={<span>{+TODAY.slice(8)}/{+TODAY.slice(5, 7)}</span>} value={idr(total)}>
				{/* fewer than three month ends say nothing about a trend */}
				{trend.length >= 3 && <Trend points={trend.map((p) => p.total)} first={trend[0].month} />}
			</Pass>
			<Seg value={view} options={views} onChange={setView} />
			{view === "rekening" && <Accounts s={s} open={open} />}
			{view === "tabungan" && <Savings s={s} month={month} />}
			{view === "emas" && <Gold s={s} />}
		</>
	);
}

function Trend({ points, first }: { points: number[]; first: string }) {
	const lo = Math.min(...points), hi = Math.max(...points);
	const y = (v: number) => 52 - ((v - lo) / (hi - lo || 1)) * 44;
	const x = (i: number) => (i / (points.length - 1)) * 300;
	return (
		<div className="mt-2">
			<svg viewBox="0 0 300 60" className="w-full" role="img" aria-label="Tren total aset per bulan">
				<polyline fill="none" stroke="var(--pass-muted)" strokeWidth={2} strokeLinejoin="round" points={points.map((v, i) => `${x(i)},${y(v)}`).join(" ")} />
				<circle cx={300} cy={y(points.at(-1)!)} r={4} fill="white" />
			</svg>
			<div className="flex justify-between text-[11px] text-(--pass-muted)"><span>{shortMonth(first)}</span><span>Sekarang</span></div>
		</div>
	);
}

function Accounts({ s, open }: { s: Store; open: (d: Draft, hint?: string) => void }) {
	const [adjusting, setAdjusting] = useState<Account | null>(null);
	const [actual, setActual] = useState(0);
	const gap = adjusting ? checkGap(s.entries, adjusting.starting, { account: adjusting.id, date: TODAY, actual }) : 0;
	return (
		<>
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

function Savings({ s, month }: { s: Store; month: string }) {
	const [detail, setDetail] = useState<string | null>(null);
	const savings = s.accounts.filter((a) => a.savings);
	const open = s.fund(detail ?? undefined);
	if (open) return <FundDetail s={s} fund={open} back={() => setDetail(null)} />;
	return (
		<>
			{!s.funds.length && <p className={`${card} py-3 text-sm text-muted-foreground`}>Belum ada Dana Tahunan. Tambahkan di Rencana › Dana Tahunan.</p>}
			{s.funds.map((f) => <FundCard key={f.id} s={s} fund={f} month={month} onOpen={() => setDetail(f.id)} />)}
			<section className={card}>
				<div className={`border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}>Uangnya ada di</div>
				{savings.map((a) => <div key={a.id} className="flex justify-between border-b border-border py-2.5 text-sm last:border-0"><span className="font-semibold">{a.name}</span><b>{idr(s.balanceOf(a))}</b></div>)}
				<p className="pb-3 text-xs text-muted-foreground">tunai untuk dana {num(s.funds.reduce((t, f) => t + s.fundCash(f), 0))} · tabungan bebas {num(s.freeSavings())}</p>
			</section>
		</>
	);
}

function Gold({ s }: { s: Store }) {
	const [buying, setBuying] = useState(false);
	const [selling, setSelling] = useState<GoldLot | null>(null);
	const [opened, setOpened] = useState<string[]>([]); // gold accounts showing their purchases; closed shows the summary only
	const held = heldLots(s.gold);
	const cost = held.reduce((t, l) => t + l.cost, 0);
	const value = s.goldValue(held);
	// gold is one pool of grams, split between funds (Alokasikan) and free gold
	const split = [...s.funds.map((f) => ({ name: f.name, g: s.fundGrams(f) })).filter((x) => x.g > 0), { name: "Bebas", g: s.freeGrams() }];
	// per gold account (client, 2026-12-08): selling depends on where the gold is held
	const known = (l: GoldLot) => (s.goldAccounts.some((a) => a.id === l.account) ? (l.account ?? "") : "");
	const places = [...s.goldAccounts.map((a) => a.id).filter((id) => held.some((l) => known(l) === id)), ...(held.some((l) => !known(l)) ? [""] : [])];
	return (
		<>
			<section className={`${card} py-3`}>
				<div className="flex items-baseline justify-between"><span className={`${caps} text-muted-foreground`}>Emas · {grams(held.reduce((t, l) => t + l.grams, 0))}</span><span className="text-xs text-muted-foreground">modal {num(cost)}</span></div>
				<div className="mt-1 flex items-baseline justify-between"><span className="text-2xl font-extrabold">{num(value)}</span>{s.price && <b className={value >= cost ? "text-good" : "text-destructive"}>{value >= cost ? "+" : "−"}{num(Math.abs(value - cost))}</b>}</div>
				{s.price ? (
					<>
						<div className="mt-2 grid grid-cols-2 gap-2 text-xs">
							<div className="rounded-xl bg-muted px-3 py-2"><span className="text-muted-foreground">Harga beli BSI</span><b className="block text-sm">{num(s.price.buy)} /g</b></div>
							<div className="rounded-xl bg-muted px-3 py-2"><span className="text-muted-foreground">Jual kembali</span><b className="block text-sm">{num(s.price.sell)} /g</b></div>
						</div>
						<p className="mt-1.5 text-xs text-muted-foreground">Harga {niceDate(s.price.date)}</p>
					</>
				) : (
					<p className="mt-1.5 text-xs text-amber-ink">Harga emas belum bisa diambil. Nilai dihitung dari harga beli.</p>
				)}
			</section>
			<section className={card}>
				<div className={`border-b border-border pt-3 pb-2 text-muted-foreground ${caps}`}>Dibagi ke</div>
				{split.map((x) => (
					<div key={x.name} className="flex items-baseline justify-between border-b border-border py-2.5 text-sm">
						<span><b>{x.name}</b> · {grams(x.g)}</span>
						<b>{num(Math.round(x.g * s.gramWorth()))}</b>
					</div>
				))}
				<p className="py-2.5 text-xs text-muted-foreground">Bagi emas ke dana lewat Alokasikan › Emas di Rencana › Dana Tahunan.</p>
			</section>
			{places.map((p) => {
				const lots = held.filter((l) => known(l) === p).sort((a, b) => b.date.localeCompare(a.date));
				const open = opened.includes(p);
				const groupCost = lots.reduce((t, l) => t + l.cost, 0);
				const worth = s.goldValue(lots);
				const gain = worth - groupCost;
				return (
					<section key={p} className={card}>
						<button aria-expanded={open} className={`w-full py-3 text-left ${open ? "border-b border-border" : ""}`} onClick={() => setOpened(open ? opened.filter((x) => x !== p) : [...opened, p])}>
							<span className="flex items-center justify-between gap-2">
								<b>{p ? s.account(p) : "Emas"} · {grams(lots.reduce((t, l) => t + l.grams, 0))}</b>
								<span className="flex items-center gap-1 text-xs font-bold text-muted-foreground">{lots.length} pembelian {open ? <CaretDownIcon size={14} weight="bold" /> : <CaretRightIcon size={14} weight="bold" />}</span>
							</span>
							<span className="mt-1 flex items-baseline justify-between text-sm">
								<span className="text-muted-foreground">modal {num(groupCost)} → <b className="text-foreground">{num(worth)}</b></span>
								{s.price && <b className={gain >= 0 ? "text-good" : "text-destructive"}>{gain >= 0 ? "+" : "−"}{num(Math.abs(gain))}</b>}
							</span>
						</button>
						{open && lots.map((l) => {
							const gain = s.goldValue([l]) - l.cost;
							return (
								<button key={l.id} className="flex w-full items-center gap-2 border-b border-border py-2.5 text-left last:border-0" onClick={() => setSelling(l)}>
									<span className="flex-1"><b className="block">{grams(l.grams)}</b><span className="text-xs text-muted-foreground">{niceDate(l.date)} · beli {num(Math.round(l.cost / l.grams))} /g</span></span>
									{s.price && <b className={gain >= 0 ? "text-good" : "text-destructive"}>{gain >= 0 ? "+" : "−"}{num(Math.abs(gain))}</b>}
									<CaretRightIcon size={16} weight="bold" className="text-muted-foreground" />
								</button>
							);
						})}
					</section>
				);
			})}
			<button className={`${primary} w-full`} onClick={() => setBuying(true)}>+ Beli emas</button>
			{buying && <BuyGold s={s} onDone={() => setBuying(false)} />}
			{selling && <Lot s={s} lot={s.gold.find((l) => l.id === selling.id) ?? selling} onDone={() => setSelling(null)} />}
		</>
	);
}

const parseGrams = (t: string) => Number(t.replace(",", "."));

function BuyGold({ s, onDone }: { s: Store; onDone: () => void }) {
	const [date, setDate] = useState(TODAY);
	const [g, setG] = useState("");
	const [cost, setCost] = useState(0);
	const [account, setAccount] = useState(s.accounts.find((a) => a.savings)?.id ?? s.accounts[0]?.id ?? "");
	const [fund, setFund] = useState("");
	const [gold, setGold] = useState(s.goldAccounts[0]?.id ?? "");
	const [busy, setBusy] = useState(false);
	const fromSavings = !!s.accounts.find((a) => a.id === account)?.savings;
	const owned = account === "";
	const ok = parseGrams(g) > 0 && cost > 0 && !!date && !!gold;
	return (
		<Sheet title="Beli emas" onClose={onDone}>
			<div className={`${card} space-y-3 py-4`}>
				<div className="grid grid-cols-2 gap-2">
					<div><label className={label} htmlFor="gdate">Tanggal</label><input id="gdate" type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></div>
					<div><label className={label} htmlFor="ggram">Berat (gram)</label><input id="ggram" inputMode="decimal" className={field} placeholder="mis. 1,5" value={g} onChange={(e) => setG(e.target.value)} /></div>
				</div>
				<div><label className={label} htmlFor="gcost">Harga total</label><Money id="gcost" value={cost} onChange={setCost} />{s.price && parseGrams(g) > 0 && <p className="mt-1 text-xs text-muted-foreground">Harga BSI hari ini {idr(Math.round(parseGrams(g) * s.price.buy))}</p>}</div>
				<div>
					<label className={label} htmlFor="gacc">Dari rekening</label>
					<select id="gacc" className={field} value={account} onChange={(e) => setAccount(e.target.value)}>
						{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
						<option value="">Sudah punya (dibeli sebelum Bubasha)</option>
					</select>
				</div>
				{s.goldAccounts.length > 1 && (
					<div>
						<label className={label} htmlFor="ggold">Disimpan di</label>
						<select id="ggold" className={field} value={gold} onChange={(e) => setGold(e.target.value)}>
							{s.goldAccounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
						</select>
					</div>
				)}
				<div>
					<label className={label} htmlFor="gfund">Untuk</label>
					<select id="gfund" className={field} value={fund} onChange={(e) => setFund(e.target.value)}>
						<option value="">Emas bebas</option>
						{s.funds.map((f) => <option key={f.id} value={f.id}>Dana {f.name}</option>)}
					</select>
				</div>
			</div>
			<p className={`rounded-xl px-3 py-2 text-sm ${fromSavings || owned ? "bg-good-soft text-good" : "bg-amber-soft text-amber-ink"}`}>
				{owned ? "Hanya emasnya yang dicatat: saldo rekening dan Uang Harian tidak berubah." : fromSavings ? "Dari tabungan: Uang Harian tidak berubah." : `Dari ${s.account(account)}: Uang Harian ${shortMonth(date.slice(0, 7))} turun ${idr(cost)} (ditabung, bukan belanja).`}
			</p>
			<button className={`${primary} w-full`} disabled={!ok || busy} onClick={async () => { setBusy(true); const done = await s.buyGold({ date, grams: parseGrams(g), cost, account: account || undefined, fund: fund || undefined, gold }); setBusy(false); if (done) onDone(); }}>{busy ? "Menyimpan…" : "Simpan"}</button>
		</Sheet>
	);
}

// one purchase: what it cost, what it is worth today, the gain or loss; selling is one tap further
function Lot({ s, lot, onDone }: { s: Store; lot: GoldLot; onDone: () => void }) {
	const [selling, setSelling] = useState(false);
	const [date, setDate] = useState(TODAY);
	const worth = s.goldValue([lot]);
	const [amount, setAmount] = useState(worth);
	const [account, setAccount] = useState(s.accounts.find((a) => a.savings)?.id ?? s.accounts[0]?.id ?? "");
	const [busy, setBusy] = useState(false);
	const [confirm, setConfirm] = useState(false);
	const gain = worth - lot.cost;
	// grams free gold cannot cover come out of one fund, which keeps that share of the money as cash
	const take = Math.max(0, Math.round((lot.grams - Math.max(0, s.freeGrams())) * 1e4) / 1e4);
	const sources = s.funds.filter((f) => s.fundGrams(f) >= take);
	const [from, setFrom] = useState(sources[0]?.id ?? "");
	const rows: [string, string, string?][] = [
		["Dibeli", niceDate(lot.date)],
		["Berat", grams(lot.grams)],
		["Disimpan di", s.goldAccounts.find((a) => a.id === lot.account)?.name ?? "Emas"],
		["Harga beli", idr(lot.cost), `${num(Math.round(lot.cost / lot.grams))} /g`],
		["Nilai sekarang", s.price ? idr(worth) : "Harga belum ada", s.price ? `jual kembali ${num(s.price.sell)} /g` : undefined],
	];
	return (
		<Sheet title={`Emas ${grams(lot.grams)}`} onClose={onDone}>
			<div className={card}>
				{rows.map(([k, v, sub]) => (
					<div key={k} className="flex items-baseline justify-between gap-3 border-b border-border py-2.5 text-sm">
						<span className="text-muted-foreground">{k}</span>
						<span className="text-right"><b>{v}</b>{sub && <span className="block text-xs text-muted-foreground">{sub}</span>}</span>
					</div>
				))}
				<div className={`flex items-baseline justify-between py-3 font-extrabold ${!s.price ? "" : gain >= 0 ? "text-good" : "text-destructive"}`}>
					<span>{gain >= 0 ? "Untung" : "Rugi"}</span>
					<span>{s.price ? `${gain >= 0 ? "+" : "−"}${idr(Math.abs(gain))} (${((gain / lot.cost) * 100).toLocaleString("id-ID", { maximumFractionDigits: 1 })}%)` : "—"}</span>
				</div>
			</div>
			{!selling ? (
				<>
					<button className={`${button} w-full`} onClick={() => setSelling(true)}>Jual emas ini</button>
					<button className="w-full py-2 text-xs font-bold text-destructive" onClick={async () => { if (!confirm) return setConfirm(true); if (await s.removeGold(lot)) onDone(); }}>
						{confirm ? `Ketuk lagi untuk menghapus${lot.entry ? " (transaksi belinya ikut terhapus)" : ""}` : "Hapus, salah catat"}
					</button>
				</>
			) : (
				<>
					<div className={`${card} space-y-3 py-4`}>
						<div><label className={label} htmlFor="samount">Uang yang diterima</label><Money id="samount" value={amount} onChange={setAmount} /></div>
						<div className="grid grid-cols-2 gap-2">
							<div><label className={label} htmlFor="sdate">Tanggal</label><input id="sdate" type="date" className={field} value={date} onChange={(e) => setDate(e.target.value)} /></div>
							<div>
								<label className={label} htmlFor="sacc">Masuk ke</label>
								<select id="sacc" className={field} value={account} onChange={(e) => setAccount(e.target.value)}>
									{s.accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
								</select>
							</div>
						</div>
					</div>
					{take > 0 && (
						<div className={`${card} space-y-2 py-3`}>
							<p className="text-sm">Emas bebas tinggal {grams(Math.max(0, s.freeGrams()))}, jadi {grams(take)} diambil dari dana. Uang hasil jualnya untuk bagian itu jadi tunai dana tersebut.</p>
							{sources.length ? (
								<>
									<label className={label} htmlFor="sfund">Diambil dari</label>
									<select id="sfund" className={field} value={from} onChange={(e) => setFrom(e.target.value)}>
										{sources.map((f) => <option key={f.id} value={f.id}>Dana {f.name} · {grams(s.fundGrams(f))}</option>)}
									</select>
								</>
							) : (
								<p className="text-sm text-amber-ink">Tidak ada satu dana yang punya {grams(take)}. Ambil kembali emas dari dana dulu (Alokasikan › Emas).</p>
							)}
						</div>
					)}
					<button className={`${primary} w-full`} disabled={!amount || !account || busy || (take > 0 && !from)} onClick={async () => { setBusy(true); const done = await s.sellGold(lot.id, date, amount, account, take > 0 ? { fund: from, grams: take } : undefined); setBusy(false); if (done) onDone(); }}>{busy ? "Menyimpan…" : "Jual"}</button>
				</>
			)}
		</Sheet>
	);
}
