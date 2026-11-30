// Shared building blocks. Every page composes these; see docs/DESIGN.md before adding a new one.
import type { ReactNode } from "react";
import { BasketIcon, CarIcon, CoffeeIcon, HouseLineIcon, LightningIcon, MoneyIcon, PiggyBankIcon, ArrowsLeftRightIcon, UserIcon } from "@phosphor-icons/react";
import { idr, niceDate } from "../lib/finance";
import type { Record_, Store } from "../lib/store";

export const field = "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/20";
export const card = "rounded-(--card-radius) border border-border/60 bg-card p-5 shadow-[0_1px_2px_rgb(13_22_43/0.04),0_8px_24px_-12px_rgb(13_22_43/0.12)]";
export const label = "mb-1 block text-xs font-medium text-muted-foreground";
export const button = "min-h-11 rounded-xl border border-input bg-card px-3 text-sm font-semibold transition hover:bg-muted disabled:opacity-40";
export const primary = "min-h-11 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition hover:bg-primary/85 disabled:opacity-40";

export const monthName = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("id-ID", { month: "long", year: "numeric" });

/** One per page, holding that page's single most important number. */
export function Hero({ title, value, negative, children }: { title: string; value: string; negative?: boolean; children?: ReactNode }) {
	return (
		<section className="hero rounded-(--card-radius) p-6 shadow-xl" style={{ background: "var(--hero)", color: "var(--hero-fg)" }}>
			<div className="text-sm text-(--hero-muted)">{title}</div>
			<div className={`mt-1 text-[2.6rem] leading-tight font-bold tracking-tight tabular-nums ${negative ? "text-destructive" : ""}`}>{value}</div>
			{children}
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
		<div className="flex rounded-xl bg-muted p-1">
			{options.map(([o, name]) => (
				<button key={o} type="button" aria-pressed={o === value} onClick={() => onChange(o)} className={`flex-1 rounded-lg py-2 text-sm font-medium transition ${o === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}>
					{name}
				</button>
			))}
		</div>
	);
}

export function MonthSwitch({ month, months, onChange }: { month: string; months: string[]; onChange: (m: string) => void }) {
	const i = months.indexOf(month);
	return (
		<div className="flex items-center justify-between">
			<button className={button} aria-label="Bulan sebelumnya" disabled={i <= 0} onClick={() => onChange(months[i - 1])}>◀</button>
			<b>{monthName(month)}</b>
			<button className={button} aria-label="Bulan berikutnya" disabled={i >= months.length - 1} onClick={() => onChange(months[i + 1])}>▶</button>
		</div>
	);
}

const ICONS: Record<string, typeof BasketIcon> = {
	"Kebutuhan Harian": BasketIcon, Pleasure: CoffeeIcon, Pembayaran: CarIcon, Tagihan: LightningIcon, Tabungan: PiggyBankIcon, Personal: UserIcon, Pemasukan: MoneyIcon,
};

export function EntryRow({ e, s, onOpen }: { e: Record_; s: Store; onOpen: () => void }) {
	const category = s.category(e.item);
	const Icon = e.kind === "transfer" ? ArrowsLeftRightIcon : (ICONS[category?.group ?? ""] ?? HouseLineIcon);
	const title = e.note || category?.name || (e.kind === "transfer" ? "Pindah Buku" : "Pemasukan Lain");
	const where = e.kind === "transfer" ? `${s.account(e.account)} → ${s.account(e.toAccount)}` : s.account(e.account);
	return (
		<button className="flex w-full items-center gap-3 py-2 text-left" onClick={onOpen}>
			<span className="grid size-10 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
				<Icon size={20} weight="duotone" />
			</span>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-medium">{title}</span>
				<span className="block truncate text-xs text-muted-foreground">{[category?.name, where, e.who].filter(Boolean).join(" · ")}</span>
			</span>
			<span className={`text-sm font-semibold tabular-nums ${e.kind === "income" ? "text-emerald-700" : ""}`}>
				{e.kind === "income" ? "+" : e.kind === "expense" ? "-" : ""}
				{idr(e.amount)}
				<span className="block text-right text-[11px] font-normal text-muted-foreground">{niceDate(e.date)}</span>
			</span>
		</button>
	);
}
