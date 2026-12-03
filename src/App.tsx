// PROTOTYPE shell: header, current page, bottom tab bar, sign-in gate. Design rules live in docs/DESIGN.md.
import "@fontsource-variable/plus-jakarta-sans";
import { useEffect, useState } from "react";
import { ChartLineUpIcon, ClockCounterClockwiseIcon, GearSixIcon, HouseIcon, ListChecksIcon, WalletIcon } from "@phosphor-icons/react";
import { button, Logo, primary, Sheet } from "./components/bits";
import EntryForm from "./components/EntryForm";
import SignIn from "./components/SignIn";
import { supabase } from "./lib/supabase";
import { fixedLines } from "./lib/budget";
import { niceDate } from "./lib/finance";
import { TODAY, useStore, type Draft } from "./lib/store";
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
	["balances", "Saldo", WalletIcon],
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

	// braces matter: scrollTo returns a promise in new browsers, and an effect must not return one
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [tab]);

	useEffect(() => {
		if (PAGE_BUILD) return;
		// fires once with the saved session, then on every sign-in and sign-out
		const { data } = supabase.auth.onAuthStateChange((_event, session) => {
			setSignedIn(!!session);
			if (!session) setTab("today");
		});
		return () => data.subscription.unsubscribe();
	}, []);

	const open = (start: Draft, hint?: string) => setForm({ start, hint });
	const title = TABS.find((t) => t[0] === tab)?.[1] ?? (tab === "settings" ? "Pengaturan" : "Kategori");
	const onSaved = (d: Draft) => {
		const line = fixedLines(s.book, d.month, TODAY).find((l) => l.item === d.item);
		if (d.kind !== "income" && line && !line.completed) setAskPaid({ item: line.item, month: d.month });
	};

	return (
		<div className="min-h-screen">
			<main className="mx-auto max-w-md space-y-3.5 px-4 pt-3 pb-32">
				<p className="text-center text-[11px] font-semibold text-muted-foreground">Prototipe · data contoh · hari ini {niceDate(TODAY)}</p>

				{signedIn === null ? null : !signedIn ? (
					<SignIn s={s} />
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

			{signedIn && (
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

			{signedIn && form && <EntryForm s={s} start={form.start} hint={form.hint} onClose={() => setForm(null)} onSaved={onSaved} />}
			{signedIn && askPaid && (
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
