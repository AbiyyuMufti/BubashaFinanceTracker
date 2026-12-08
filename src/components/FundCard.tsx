// One Dana Tahunan as a card, the same in Rencana and Aset: when and how much (blue), where the money is
// (grey cash, yellow gold), and this month's advice (the box at the bottom).
import { CaretRightIcon } from "@phosphor-icons/react";
import { fundLines, fundPlan, type Fund } from "../lib/budget";
import { niceDate } from "../lib/finance";
import type { Store } from "../lib/store";
import { Bar, card, num } from "./bits";

const mon = (month: string) => new Date(month + "-01T00:00").toLocaleDateString("id-ID", { month: "short" });
const grams = (g: number) => `${g.toLocaleString("id-ID", { maximumFractionDigits: 4 })} g`;

export function Deadline({ fund, month }: { fund: Fund; month: string }) {
	if (!fund.due) return <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">tanpa tanggal</span>;
	const left = (+fund.due.slice(0, 4) - +month.slice(0, 4)) * 12 + +fund.due.slice(5, 7) - +month.slice(5, 7);
	return <span className="rounded-full bg-[#EEF2FF] px-2.5 py-1 text-xs font-bold text-[#3730A3]">bayar {new Date(fund.due + "T00:00").toLocaleDateString("id-ID", { day: "numeric", month: "short", ...(fund.due.slice(0, 4) !== month.slice(0, 4) && { year: "numeric" }) })}{left > 0 && ` · ${left} bln lagi`}</span>;
}

export function Where({ s, fund }: { s: Store; fund: Fund }) {
	const g = s.fundGrams(fund);
	const cash = s.fundCash(fund);
	if (!cash && g <= 0) return null;
	return (
		<span className="mt-2 flex flex-wrap gap-1.5 text-xs font-semibold">
			{cash > 0 && <span className="rounded-lg bg-muted px-2 py-1 text-foreground">Tunai {num(cash)}</span>}
			{g > 0 && <span className="rounded-lg bg-[#FEF9C3] px-2 py-1 text-[#854D0E]">Emas {grams(g)} · {num(Math.round(g * s.gramWorth()))}</span>}
		</span>
	);
}

export default function FundCard({ s, fund, month, onOpen }: { s: Store; fund: Fund; month: string; onOpen: () => void }) {
	const line = fundLines(s.book, month).find((l) => l.fund === fund.id);
	const worth = s.fundWorth(fund);
	const next = fundPlan(s.book, fund, month)[1];
	const box = "mt-2 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-sm";
	return (
		<button className={`${card} block w-full py-3 text-left`} onClick={onOpen}>
			<span className="flex items-center justify-between gap-2">
				<span className="flex items-center gap-1 font-bold">{fund.name}<CaretRightIcon size={14} weight="bold" className="text-muted-foreground" /></span>
				<Deadline fund={fund} month={month} />
			</span>
			<span className="mt-1.5 flex items-baseline justify-between">
				<span className="text-xl font-extrabold">{num(worth)}</span>
				{fund.due ? <span className="text-xs text-muted-foreground">dari {num(fund.target)}</span> : <span className="text-xs text-muted-foreground">terkumpul</span>}
			</span>
			{fund.due && <span className="mt-1.5 block"><Bar part={worth / (fund.target || 1)} /></span>}
			<Where s={s} fund={fund} />
			{line && line.bill > 0 && (
				<span className={`${box} bg-good-soft font-semibold text-good`}><span>Lunas {line.billDate && niceDate(line.billDate)} ✓ {num(line.bill)}</span>{fund.due && <span className="text-xs font-normal">mulai tabungan {fund.due.slice(0, 4)}</span>}</span>
			)}
			{line?.due ? (
				line.kept >= line.advice ? (
					<span className={`${box} bg-good-soft font-semibold text-good`}><span>Jatuh tempo bulan ini</span><span>cukup ✓</span></span>
				) : (
					<span className={`${box} bg-amber-soft font-semibold text-amber-ink`}><span>Jatuh tempo bulan ini</span><span>kurang {num(line.advice - line.kept)}</span></span>
				)
			) : !line || line.advice <= 0 ? (
				!line?.bill && <span className={`${box} bg-muted text-xs text-muted-foreground`}>{fund.due ? "Sudah cukup sampai jatuh tempo" : "Tanpa saran · atur per bulan di Ubah dana"}</span>
			) : line.done ? (
				<span className={`${box} bg-good-soft`}><b className="text-good">{mon(month)} ✓ {num(line.kept)}</b>{next && <span className="text-xs text-muted-foreground">{mon(next.month)} perlu <b>{num(next.amount)}</b></span>}</span>
			) : (
				<span className={`${box} bg-amber-soft`}><span><b>Saran {mon(month)}</b> {num(line.advice - line.kept)}</span>{next && <span className="text-xs text-muted-foreground">lalu {num(next.amount)} / bln</span>}</span>
			)}
		</button>
	);
}
