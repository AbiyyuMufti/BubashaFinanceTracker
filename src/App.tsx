// App shell: header, current page, bottom tab bar, sign-in gate, loading and save errors. Design rules live in docs/DESIGN.md.
import "@fontsource-variable/plus-jakarta-sans";
import { useEffect, useState } from "react";
import { ChartLineUpIcon, ClockCounterClockwiseIcon, GearSixIcon, HouseIcon, ListChecksIcon, WalletIcon } from "@phosphor-icons/react";
import { button, Logo, primary, Sheet } from "./components/bits";
import EntryForm from "./components/EntryForm";
import { AfterNabung } from "./components/Allocate";
import SignIn from "./components/SignIn";
import { supabase } from "./lib/supabase";
import { fixedLines, fundLines, isDone } from "./lib/budget";
import { iso, niceDate } from "./lib/finance";
import { DEMO, TODAY, useStore, type Draft } from "./lib/store";
import Balances from "./pages/Balances";
import Categories from "./pages/Categories";
import History from "./pages/History";
import Plan from "./pages/Plan";
import Settings from "./pages/Settings";
import Summary from "./pages/Summary";
import Today from "./pages/Today";

const TABS = [
	["today", "Hari Ini", HouseIcon],
	["plan", "Rencana", ListChecksIcon],
	["history", "Riwayat", ClockCounterClockwiseIcon],
	["balances", "Aset", WalletIcon],
	["summary", "Ringkasan", ChartLineUpIcon],
] as const;
export type Tab = (typeof TABS)[number][0] | "settings" | "categories";

// the published preview page cannot reach Supabase, so it skips sign-in
const PAGE_BUILD = !!import.meta.env.VITE_PROTOTYPE_PAGE;

export default function App() {
	const s = useStore();
	const [tab, setTab] = useState<Tab>("today");
	const [signedIn, setSignedIn] = useState(PAGE_BUILD ? true : null); // null = still checking
	const [form, setForm] = useState<{ start: Draft; hint?: string } | null>(null);
	const [askPaid, setAskPaid] = useState<{ item: string; month: string } | null>(null);
	const [saved, setSaved] = useState(0); // a Nabung payment just saved: offer to allocate it to Dana Tahunan

	// braces matter: scrollTo returns a promise in new browsers, and an effect must not return one
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [tab]);

	useEffect(() => {
		if (PAGE_BUILD) return;
		// fires once with the saved session, then on every sign-in and sign-out
		const { data } = supabase.auth.onAuthStateChange((_event, session) => {
			setSignedIn(!!session);
			if (!session) {
				setTab("today");
				s.clear();
			}
		});
		return () => data.subscription.unsubscribe();
		// s.clear only resets state, so subscribing once is enough
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	// read the data after signing in (not inside the auth callback: supabase-js must not be called from it)
	const { load } = s;
	useEffect(() => {
		if (signedIn) void load();
	}, [signedIn, load]);

	// back to the app: a new day starts fresh (TODAY is fixed per session), otherwise pick up the other phone's changes
	useEffect(() => {
		if (PAGE_BUILD || !signedIn) return;
		const back = () => {
			if (document.visibilityState !== "visible") return;
			if (iso(new Date()) !== TODAY) location.reload();
			else void load();
		};
		document.addEventListener("visibilitychange", back);
		return () => document.removeEventListener("visibilitychange", back);
	}, [signedIn, load]);

	const open = (start: Draft, hint?: string) => setForm({ start, hint });
	const title = TABS.find((t) => t[0] === tab)?.[1] ?? (tab === "settings" ? "Pengaturan" : "Kategori");
	const onSaved = (d: Draft) => {
		if (d.isNew && d.item && d.item === s.nabung && fundLines(s.book, TODAY.slice(0, 7)).some((l) => l.advice > l.kept)) return setSaved(d.amount);
		const line = fixedLines(s.book, d.month, TODAY).find((l) => l.item === d.item);
		// the book here is from before the save: swap the old copy of this entry for the saved one
		const old = s.entries.find((e) => e.id === d.id && e.month === d.month && e.item === d.item);
		const paid = line ? line.paid - (old?.amount ?? 0) + d.amount : 0;
		if (d.kind !== "income" && !d.fund && line && !isDone({ ...line, paid })) setAskPaid({ item: line.item, month: d.month });
	};

	return (
		<div className="min-h-screen">
			{/* the home-screen app draws under the iPhone status bar: keep a strip there so content scrolls behind it */}
			<div className="fixed inset-x-0 top-0 z-10 h-[env(safe-area-inset-top)] bg-background" />
			<main className="mx-auto max-w-md space-y-3.5 px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)] pb-[calc(8rem+env(safe-area-inset-bottom))]">
				{PAGE_BUILD && <p className="text-center text-[11px] font-semibold text-muted-foreground">{DEMO ? "Demo · data rekaan, tidak disimpan" : "Pratinjau · data contoh"} · hari ini {niceDate(TODAY)}</p>}
				{s.error && (
					<p role="alert" className="flex items-center justify-between gap-2 rounded-xl bg-amber-soft px-3 py-2 text-sm font-semibold text-amber-ink">
						{s.error}
						<button className="text-xs underline" onClick={() => (s.ready ? s.clearError() : void load())}>{s.ready ? "Tutup" : "Coba lagi"}</button>
					</p>
				)}

				{signedIn === null ? null : !signedIn ? (
					<SignIn s={s} />
				) : !s.ready ? (
					!s.error && <p className="py-10 text-center text-sm text-muted-foreground">Memuat data…</p>
				) : (
					<>
						<header className="flex items-center justify-between gap-2 px-1">
							{tab === "today" ? (
								<h1 className="flex items-center gap-2 text-[19px] font-extrabold tracking-tight"><Logo size={26} />Bubasha</h1>
							) : (
								<h1 className="text-[19px] font-extrabold tracking-tight">{title}</h1>
							)}
							<button aria-label="Pengaturan" aria-current={tab === "settings" ? "page" : undefined} className={`grid size-10 place-items-center rounded-full ${tab === "settings" || tab === "categories" ? "bg-primary text-white" : "bg-card"}`} onClick={() => setTab("settings")}>
								<GearSixIcon size={20} weight="bold" />
							</button>
						</header>
						{tab === "today" && <Today s={s} open={open} goTo={setTab} />}
						{tab === "plan" && <Plan s={s} open={open} openCategories={() => setTab("categories")} />}
						{tab === "history" && <History s={s} open={open} />}
						{tab === "balances" && <Balances s={s} open={open} />}
						{tab === "summary" && <Summary s={s} open={open} />}
						{tab === "settings" && <Settings s={s} openCategories={() => setTab("categories")} signOut={() => (PAGE_BUILD ? undefined : void supabase.auth.signOut({ scope: "local" }))} />}
						{tab === "categories" && <Categories s={s} back={() => setTab("settings")} />}
					</>
				)}
			</main>

			{signedIn && s.ready && (
				<nav className="fixed inset-x-0 bottom-0 z-10 bg-card pb-[env(safe-area-inset-bottom)]">
					<div className="mx-auto flex max-w-md border-t border-border">
						{TABS.map(([id, name, Icon]) => {
							const on = tab === id;
							return (
								<button key={id} aria-current={on ? "page" : undefined} onClick={() => setTab(id)} className={`flex flex-1 flex-col items-center gap-0.5 pt-2.5 pb-3 text-[11px] font-semibold transition ${on ? "text-foreground" : "text-muted-foreground"}`}>
									<Icon size={22} weight={on ? "fill" : "regular"} />
									{name}
								</button>
							);
						})}
					</div>
				</nav>
			)}

			{signedIn && s.ready && form && <EntryForm s={s} start={form.start} hint={form.hint} onClose={() => setForm(null)} onSaved={onSaved} />}
			{signedIn && s.ready && saved > 0 && <AfterNabung s={s} saved={saved} onDone={() => setSaved(0)} />}
			{signedIn && s.ready && askPaid && (
				<Sheet title="Sudah lunas bulan ini?" onClose={() => setAskPaid(null)}>
					<p className="text-sm text-muted-foreground">{s.category(askPaid.item)?.name}: kalau sudah lunas, sisa anggarannya jadi Hemat. Kamu pilih nanti: ditabung atau masuk Uang Harian.</p>
					<div className="grid grid-cols-2 gap-2">
						<button className={button} onClick={() => setAskPaid(null)}>Belum</button>
						<button className={primary} onClick={() => { s.setLine(askPaid.month, askPaid.item, { completed: true }); setAskPaid(null); }}>Ya, selesai</button>
					</div>
				</Sheet>
			)}
		</div>
	);
}
