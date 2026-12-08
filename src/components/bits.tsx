// Shared building blocks. Every page composes these; see docs/DESIGN.md before adding a new one.
import { useRef, useState, type ReactNode } from "react";
import { ArrowsLeftRightIcon, BasketIcon, CaretLeftIcon, CaretRightIcon, CarIcon, CheckIcon, CoffeeIcon, ExclamationMarkIcon, HouseLineIcon, LightningIcon, MoneyIcon, PiggyBankIcon, QuestionIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { isDone } from "../lib/budget";
import { idr } from "../lib/finance";
import { PEOPLE, TODAY, type Person, type Record_, type Store } from "../lib/store";

export const field = "w-full rounded-xl border border-input bg-card px-3 py-2.5 text-base outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/15";
export const card = "rounded-[14px] bg-card px-4 shadow-[0_1px_2px_rgb(15_23_42/0.06)]";
export const label = "mb-1 block text-xs font-semibold text-muted-foreground";
export const button = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full border border-input bg-card px-4 text-sm font-bold transition active:scale-[.98] disabled:opacity-40";
export const primary = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground shadow-[inset_0_1px_0_rgb(255_255_255/0.2),0_10px_20px_-12px_rgb(15_23_42/0.8)] transition active:scale-[.98] disabled:opacity-40";
export const caps = "text-[10px] font-extrabold tracking-[.07em] uppercase";

export const monthName = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" });
export const shortMonth = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("id-ID", { month: "short", year: "numeric" });
export const daysAgo = (date: string) => Math.round((Date.parse(TODAY) - Date.parse(date)) / 864e5);
export const ago = (date: string) => ({ 0: "hari ini", 1: "kemarin" })[daysAgo(date)] ?? `${daysAgo(date)} hari lalu`;
/** Rupiah without "Rp", for tables where the column already says RP. */
export const num = (n: number) => (n < 0 ? "−" : "") + Math.abs(n).toLocaleString("id-ID");

/** Arrows inside the pass label: step days on Hari Ini, months elsewhere. */
export function Stepper({ text, prev, next, what }: { text: string; prev?: () => void; next?: () => void; what: string }) {
	const arrow = "grid size-8 place-items-center rounded-full bg-white/10 text-white disabled:opacity-25";
	return (
		<span className="flex items-center gap-1.5">
			<button className={arrow} aria-label={`${what} sebelumnya`} disabled={!prev} onClick={prev}><CaretLeftIcon size={14} weight="bold" /></button>
			{text}
			<button className={arrow} aria-label={`${what} berikutnya`} disabled={!next} onClick={next}><CaretRightIcon size={14} weight="bold" /></button>
		</span>
	);
}

/** The boarding pass: one per page, holding that page's single most important number. */
export function Pass({ title, right, value, negative, valueClass = "", note, stamp, segs, children }: {
	title: string; right?: ReactNode; value: string; negative?: boolean; valueClass?: string; note?: ReactNode; stamp?: string;
	segs?: (readonly [string, string, boolean?])[]; children?: ReactNode;
}) {
	return (
		<section className="overflow-hidden rounded-[14px] bg-card shadow-[0_1px_2px_rgb(15_23_42/0.06),0_14px_28px_-18px_rgb(15_23_42/0.35)]">
			<div className="relative bg-primary px-[18px] pt-3.5 pb-[18px] text-white">
				<div className={`flex min-h-8 items-center justify-between text-(--pass-muted) ${caps} text-[11px]`}>
					<span>{title}</span>
					{right}
				</div>
				<div className={`mt-1.5 text-[40px] leading-tight font-extrabold tracking-[-.03em] ${negative ? "text-[#FF8A80]" : valueClass}`}>{value}</div>
				{note && <div className="text-xs text-(--pass-text)">{note}</div>}
				{stamp && <span className="stamp absolute top-14 right-[18px] rounded-md border-2 border-[#FF8A80] px-2 py-1 text-xs font-extrabold tracking-[.08em] text-[#FF8A80]">{stamp}</span>}
				{children}
			</div>
			{segs && (
				<>
					<div className="tear" />
					<div className="grid grid-cols-3 px-1.5 pt-1 pb-3.5">
						{segs.map(([k, v, bad]) => (
							<div key={k} className="px-3 py-1.5 not-first:border-l not-first:border-border">
								<div className={`${caps} text-muted-foreground`}>{k}</div>
								<div className={`mt-0.5 text-[15px] font-bold ${bad ? "text-destructive" : ""}`}>{v}</div>
							</div>
						))}
					</div>
				</>
			)}
		</section>
	);
}

export function Money({ value, onChange, onBlur, className = "", id, disabled }: { value: number; onChange: (n: number) => void; onBlur?: () => void; className?: string; id: string; disabled?: boolean }) {
	return (
		<input
			id={id}
			disabled={disabled}
			onBlur={onBlur}
			inputMode="numeric"
			className={`${field} tabular-nums disabled:bg-muted disabled:text-muted-foreground ${className}`}
			value={value ? value.toLocaleString("id-ID") : ""}
			placeholder="0"
			onChange={(e) => onChange(+e.target.value.replace(/\D/g, ""))}
		/>
	);
}

// edited on the phone, saved once when the field is left: each save is a trip to the database
export function SavedMoney({ value, onSave, ...rest }: { value: number; onSave: (n: number) => void; className?: string; id: string; disabled?: boolean }) {
	const [draft, setDraft] = useState<number | null>(null);
	return <Money {...rest} value={draft ?? value} onChange={setDraft} onBlur={() => { if (draft !== null && draft !== value) onSave(draft); setDraft(null); }} />;
}

export function Seg<T extends string>({ value, options, onChange, small }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void; small?: boolean }) {
	return (
		<div className="flex gap-1 rounded-full border border-border bg-card p-1">
			{options.map(([o, name]) => (
				<button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className={`flex-1 rounded-full ${small ? "px-2.5 py-1 text-xs" : "py-2 text-sm"} font-bold whitespace-nowrap transition ${o === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
					{name}
				</button>
			))}
		</div>
	);
}

export function Chip({ on, onClick, children, label }: { on?: boolean; onClick: () => void; children: ReactNode; label?: string }) {
	return (
		<button aria-pressed={on} aria-label={label} onClick={onClick} className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-1.5 whitespace-nowrap text-xs font-bold transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
			{children}
		</button>
	);
}

/** A sheet that slides up from the bottom; the page behind stays in place. */
// tall: keeps its height while a search narrows the list, so results stay above the phone's keyboard
export function Sheet({ title, onClose, children, tall }: { title: string; onClose: () => void; children: ReactNode; tall?: boolean }) {
	return (
		<div className="fade-in fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40" onClick={onClose}>
			<div role="dialog" aria-modal="true" aria-label={title} className={`sheet-in max-h-[88vh] ${tall ? "h-[88vh]" : ""} w-full max-w-md overflow-y-auto rounded-t-3xl bg-background px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]`} onClick={(e) => e.stopPropagation()}>
				<div className="mx-auto mb-3 h-1 w-10 rounded-full bg-input" />
				<div className="mb-3 flex items-center justify-between">
					<h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
					<button className="grid size-9 place-items-center rounded-full bg-card" aria-label="Tutup" onClick={onClose}><XIcon size={16} weight="bold" /></button>
				</div>
				<div className="space-y-3">{children}</div>
			</div>
		</div>
	);
}

export function Bar({ part, tone = "ink" }: { part: number; tone?: "ink" | "amber" | "red" }) {
	const color = { ink: "bg-primary", amber: "bg-amber", red: "bg-destructive" }[tone];
	return (
		<div className="h-1 overflow-hidden rounded-full bg-[#EDF0F4]">
			<div className={`grow-x h-full rounded-full ${color}`} style={{ width: `${Math.min(1, Math.max(0, part)) * 100}%` }} />
		</div>
	);
}

/** Status of a fixed item: paid in full, part paid (percent), not paid yet, or over its plan. */
export function StatusDot({ paid, planned, completed }: { paid: number; planned: number; completed: boolean }) {
	const box = "grid size-9 shrink-0 place-items-center rounded-full";
	if (isDone({ paid, planned, completed })) return <span className={`${box} bg-good text-white`} title="Lunas"><CheckIcon size={18} weight="bold" /></span>;
	if (paid > planned) return <span className={`${box} bg-destructive text-white`} title="Lebih dari anggaran"><ExclamationMarkIcon size={18} weight="bold" /></span>;
	if (!paid) return <span className={`${box} border-2 border-dashed border-input`} title="Belum dibayar" />;
	const pct = Math.floor((paid / planned) * 100);
	return (
		<span className={`${box} relative text-[11px] font-extrabold`} title={`${pct}% terbayar`} style={{ background: `conic-gradient(var(--amber) ${pct * 3.6}deg, #EDF0F4 0)` }}>
			<span className="absolute inset-[3px] grid place-items-center rounded-full bg-card">{pct}</span>
		</span>
	);
}

const ICONS: Record<string, typeof BasketIcon> = {
	"Kebutuhan Harian": BasketIcon, Pleasure: CoffeeIcon, Pembayaran: CarIcon, Tagihan: LightningIcon, Tabungan: PiggyBankIcon, Personal: UserIcon, Pemasukan: MoneyIcon,
};

export const entryTitle = (e: Record_, s: Store) => e.note || s.category(e.item)?.name || (e.kind === "transfer" ? "Pindah Buku" : "Pemasukan Lain");
export const signed = (e: Record_) => (e.kind === "income" ? "+" : e.kind === "expense" ? "−" : "") + num(e.amount);

/** Swipe a row left to reveal "Ubah", so an entry is not edited by an accidental tap. Works with touch and mouse. */
export function Swipe({ onEdit, children }: { onEdit: () => void; children: ReactNode }) {
	const [x, setX] = useState(0);
	const [dragging, setDragging] = useState(false);
	const drag = useRef<{ from: number; base: number } | null>(null);
	const OPEN = -76;
	return (
		<div className="relative overflow-hidden">
			<button className="absolute inset-y-0 right-0 w-[76px] bg-primary text-xs font-bold text-white" tabIndex={x ? 0 : -1} onClick={() => { setX(0); onEdit(); }}>Ubah</button>
			<div
				className="relative touch-pan-y bg-card select-none"
				style={{ transform: `translateX(${x}px)`, transition: dragging ? "none" : "transform .18s" }}
				onPointerDown={(e) => { drag.current = { from: e.clientX, base: x }; setDragging(true); }}
				onPointerMove={(e) => drag.current && setX(Math.max(OPEN, Math.min(0, drag.current.base + e.clientX - drag.current.from)))}
				onPointerUp={() => { drag.current = null; setDragging(false); setX(x < OPEN / 2 ? OPEN : 0); }}
				onPointerCancel={() => { drag.current = null; setDragging(false); setX(0); }}
				onClick={() => x && setX(0)}
			>
				{children}
			</div>
		</div>
	);
}

/** One entry in a board list. Edit by swiping left. */
export function EntryRow({ e, s, onOpen }: { e: Record_; s: Store; onOpen: () => void }) {
	const category = s.category(e.item);
	const Icon = e.kind === "transfer" ? ArrowsLeftRightIcon : (ICONS[category?.group ?? ""] ?? HouseLineIcon);
	const where = e.kind === "transfer" ? `${s.account(e.account)} → ${s.account(e.toAccount)}` : s.account(e.account);
	return (
		<div className="border-b border-border last:border-0">
			<Swipe onEdit={onOpen}>
				<div className="flex w-full items-center gap-3 py-2.5">
					<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icon size={18} /></span>
					<span className="min-w-0 flex-1">
						<span className="block truncate font-semibold">{entryTitle(e, s)}</span>
						<span className="block truncate text-xs text-muted-foreground">{[category?.name, where, s.name(s.owner(e))].filter(Boolean).join(" · ")}</span>
					</span>
					<b className={e.kind === "income" ? "text-good" : ""}>{signed(e)}</b>
				</div>
			</Swipe>
		</div>
	);
}

/** Free money per person (tap to see each account): balance minus what is set aside there for fixed items. Zero is not shown. */
export function AccountsCard({ s }: { s: Store }) {
	const [openP, setOpenP] = useState<Person | null>(null);
	const people = PEOPLE.map((p) => {
		const accounts = s.accounts.filter((a) => !a.savings && a.owner === p).map((a) => ({ a, bal: s.balanceOf(a), res: s.reservedIn(a) })).filter((r) => r.bal - r.res !== 0);
		return { p, accounts, free: accounts.reduce((t, r) => t + r.bal - r.res, 0) };
	}).filter((r) => r.accounts.length);
	if (!people.length) return null;
	return (
		<section className={`${card} py-3.5`}>
			<div className={`flex justify-between text-muted-foreground ${caps}`}><span>Uang Harian per rekening</span><span>Bebas dipakai</span></div>
			{people.map(({ p, accounts, free }) => (
				<div key={p} className="border-b border-border last:border-0">
					<button className="flex w-full items-center justify-between gap-3 py-2.5 text-left" aria-expanded={openP === p} onClick={() => setOpenP(openP === p ? null : p)}>
						<b className="flex items-center gap-1 text-sm"><CaretRightIcon size={12} weight="bold" className={`transition ${openP === p ? "rotate-90" : ""}`} />{s.name(p)}</b>
						<b className={free < 0 ? "text-destructive" : ""}>{idr(free)}</b>
					</button>
					{openP === p && accounts.map(({ a, bal, res }) => (
						<div key={a.id} className="flex items-center justify-between gap-3 pb-2 pl-5">
							<span className="min-w-0"><span className="block text-sm font-semibold">{a.name}</span><span className="block text-xs text-muted-foreground">saldo {num(bal)} · dialokasikan {num(res)}</span></span>
							<span className={`text-sm font-bold ${bal - res < 0 ? "text-destructive" : ""}`}>{idr(bal - res)}</span>
						</div>
					))}
				</div>
			))}
		</section>
	);
}

/** An open balance gap: tap to record what it was. After 3 days it asks louder. */
export function GapCard({ e, s, explain }: { e: Record_; s: Store; explain: () => void }) {
	const old = daysAgo(e.date) >= 3;
	const out = e.kind === "expense";
	return (
		<section className={`fade-in rounded-[14px] border p-3.5 ${old ? "border-destructive/40 bg-destructive-soft" : "border-[#F3D27A] bg-amber-soft"}`}>
			<button className="flex w-full items-center gap-3 text-left" onClick={explain}>
				<span className={`grid size-9 shrink-0 place-items-center rounded-full text-white ${old ? "bg-destructive" : "bg-amber"}`}><QuestionIcon size={18} weight="bold" /></span>
				<span className="min-w-0 flex-1">
					<span className="block font-bold">Selisih {s.account(e.account)} {idr(e.amount)}</span>
					<span className={`block text-xs ${old ? "text-destructive" : "text-amber-ink"}`}>
						{out ? "Uang keluar belum dicatat" : "Uang masuk belum dicatat"} · {old ? `sudah ${daysAgo(e.date)} hari` : ago(e.date)}
					</span>
					{out && <span className="mt-0.5 block text-[11px] text-muted-foreground">Mengurangi Uang Harian hari itu sampai transaksinya dicatat</span>}
				</span>
				<span className={`${primary} min-h-9 px-3 text-xs`}>Catat</span>
			</button>
			<button className="mt-2 w-full text-center text-xs font-bold text-muted-foreground" onClick={() => s.settleGap(e.id)}>Lupa, catat sebagai lain-lain</button>
		</section>
	);
}

/** The logo, "Bertiga": Bubu and Baba side by side, Ayesha below. Same drawing as public/favicon.svg. */
export function Logo({ size = 28 }: { size?: number }) {
	return (
		<svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
			<rect width="64" height="64" rx="16" fill="#0F172A" />
			<circle cx="25" cy="27" r="11" fill="#fff" />
			<circle cx="39" cy="27" r="11" fill="#fff" fillOpacity=".55" />
			<circle cx="32" cy="45" r="6" fill="#E8A400" />
		</svg>
	);
}
