// Shared building blocks. Every page composes these; see docs/DESIGN.md before adding a new one.
import type { ReactNode } from "react";
import { ArrowsLeftRightIcon, BasketIcon, CaretLeftIcon, CaretRightIcon, CarIcon, CheckIcon, CoffeeIcon, ExclamationMarkIcon, HouseLineIcon, LightningIcon, MoneyIcon, PiggyBankIcon, QuestionIcon, UserIcon, XIcon } from "@phosphor-icons/react";
import { idr } from "../lib/finance";
import { TODAY, type Record_, type Store } from "../lib/store";

export const field = "w-full rounded-xl border border-input bg-card px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/15";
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

export function Money({ value, onChange, className = "", id }: { value: number; onChange: (n: number) => void; className?: string; id: string }) {
	return (
		<input
			id={id}
			inputMode="numeric"
			className={`${field} tabular-nums ${className}`}
			value={value ? value.toLocaleString("id-ID") : ""}
			placeholder="0"
			onChange={(e) => onChange(+e.target.value.replace(/\D/g, ""))}
		/>
	);
}

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
	return (
		<div className="flex gap-1 rounded-full border border-border bg-card p-1">
			{options.map(([o, name]) => (
				<button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className={`flex-1 rounded-full py-2 text-sm font-bold transition ${o === value ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
					{name}
				</button>
			))}
		</div>
	);
}

export function Chip({ on, onClick, children }: { on?: boolean; onClick: () => void; children: ReactNode }) {
	return (
		<button aria-pressed={on} onClick={onClick} className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}>
			{children}
		</button>
	);
}

/** A sheet that slides up from the bottom; the page behind stays in place. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
	return (
		<div className="fade-in fixed inset-0 z-30 flex items-end justify-center bg-slate-900/40" onClick={onClose}>
			<div role="dialog" aria-modal="true" aria-label={title} className="sheet-in max-h-[88vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-background px-4 pt-3 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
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
	if (paid > planned) return <span className={`${box} bg-destructive text-white`} title="Lebih dari anggaran"><ExclamationMarkIcon size={18} weight="bold" /></span>;
	if (completed || (planned > 0 && paid >= planned)) return <span className={`${box} bg-good text-white`} title="Lunas"><CheckIcon size={18} weight="bold" /></span>;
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

/** One entry in a board list. */
export function EntryRow({ e, s, onOpen }: { e: Record_; s: Store; onOpen: () => void }) {
	const category = s.category(e.item);
	const Icon = e.kind === "transfer" ? ArrowsLeftRightIcon : (ICONS[category?.group ?? ""] ?? HouseLineIcon);
	const where = e.kind === "transfer" ? `${s.account(e.account)} → ${s.account(e.toAccount)}` : s.account(e.account);
	return (
		<button className="flex w-full items-center gap-3 border-b border-border py-2.5 text-left last:border-0" onClick={onOpen}>
			<span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted"><Icon size={18} /></span>
			<span className="min-w-0 flex-1">
				<span className="block truncate font-semibold">{entryTitle(e, s)}</span>
				<span className="block truncate text-xs text-muted-foreground">{[category?.name, where, e.who].filter(Boolean).join(" · ")}</span>
			</span>
			<b className={e.kind === "income" ? "text-good" : ""}>{signed(e)}</b>
		</button>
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
				</span>
				<span className={`${primary} min-h-9 px-3 text-xs`}>Catat</span>
			</button>
			<button className="mt-2 w-full text-center text-xs font-bold text-muted-foreground" onClick={() => s.settleGap(e.id)}>Lupa, catat sebagai lain-lain</button>
		</section>
	);
}

/** Draft mark A, "Bertiga": Bubu and Baba side by side, Ayesha below. Not final until the client picks. */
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
