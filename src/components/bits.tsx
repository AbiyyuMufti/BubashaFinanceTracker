// Shared building blocks. Every page composes these; see docs/DESIGN.md before adding a new one.
import type { ReactNode } from "react";
import { TrashIcon } from "@phosphor-icons/react";
import { idr, type Entry } from "../lib/finance";

export const field = "w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm outline-none transition focus:border-ring focus:ring-3 focus:ring-ring/20";
export const card = "rounded-3xl border border-border/60 bg-card p-5 shadow-[0_1px_2px_rgb(13_22_43/0.04),0_8px_24px_-12px_rgb(13_22_43/0.12)]";
export const label = "mb-1 block text-xs font-medium text-muted-foreground";

/** The navy card. One per page, holding that page's single most important number. */
export function Hero({ title, value, negative, children }: { title: string; value: string; negative?: boolean; children?: ReactNode }) {
	return (
		<section className="relative overflow-hidden rounded-3xl bg-foreground p-6 text-background shadow-xl">
			<div className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-primary/40 blur-3xl" />
			<div className="relative">
				<div className="text-sm text-background/60">{title}</div>
				<div className={`mt-1 text-[2.6rem] leading-tight font-semibold tracking-tight tabular-nums ${negative ? "text-destructive" : ""}`}>{value}</div>
				{children}
			</div>
		</section>
	);
}

export function HeroStats({ items }: { items: [string, string][] }) {
	return (
		<dl className="mt-5 grid gap-3 border-t border-background/10 pt-4" style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}>
			{items.map(([k, v]) => (
				<div key={k}>
					<dt className="text-[11px] text-background/50">{k}</dt>
					<dd className="mt-0.5 text-sm font-medium tabular-nums">{v}</dd>
				</div>
			))}
		</dl>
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

export function Seg<T extends string>({ value, options, onChange }: { value: T; options: readonly T[]; onChange: (v: T) => void }) {
	return (
		<div className="flex rounded-xl bg-muted p-1">
			{options.map((o) => (
				<button
					key={o}
					type="button"
					aria-pressed={o === value}
					onClick={() => onChange(o)}
					className={`flex-1 rounded-lg py-2 text-sm font-medium capitalize transition ${o === value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
				>
					{o}
				</button>
			))}
		</div>
	);
}

export function EntryRow({ e, onDelete }: { e: Entry; onDelete: () => void }) {
	return (
		<div className="flex items-center gap-3 py-2">
			<span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground">{e.account}</span>
			<span className="min-w-0 flex-1 truncate text-sm">{e.desc || "No description"}</span>
			<span className={`text-sm font-semibold tabular-nums ${e.kind === "income" ? "text-emerald-700" : ""}`}>
				{e.kind === "income" ? "+" : "-"}
				{idr(e.amount)}
			</span>
			<button aria-label={`Delete ${e.desc || "entry"}`} className="rounded-lg p-1.5 text-muted-foreground transition hover:bg-muted hover:text-destructive" onClick={onDelete}>
				<TrashIcon size={16} />
			</button>
		</div>
	);
}
