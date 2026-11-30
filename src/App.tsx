// PROTOTYPE shell: look switcher, current page, bottom tab bar. Design rules live in docs/DESIGN.md.
import "@fontsource-variable/inter";
import { useEffect, useState } from "react";
import { CalendarBlankIcon, ClockCounterClockwiseIcon, GearSixIcon, HouseIcon, WalletIcon } from "@phosphor-icons/react";
import { card, field, label, primary, Seg } from "./components/bits";
import EntryForm from "./components/EntryForm";
import { niceDate } from "./lib/finance";
import { TODAY, useStore, type Draft } from "./lib/store";
import Balances from "./pages/Balances";
import Categories from "./pages/Categories";
import History from "./pages/History";
import Plan from "./pages/Plan";
import Settings from "./pages/Settings";
import Today from "./pages/Today";

const TABS = [
	["today", "Hari Ini", HouseIcon],
	["plan", "Rencana", CalendarBlankIcon],
	["history", "Riwayat", ClockCounterClockwiseIcon],
	["balances", "Saldo", WalletIcon],
	["settings", "Pengaturan", GearSixIcon],
] as const;
type Tab = (typeof TABS)[number][0] | "categories";
const LOOKS = [["a", "Desain A · Navy"], ["b", "Desain B · Taman"]] as const;

function savedLook() {
	try {
		return localStorage.getItem("bubasha-look") === "b" ? "b" : "a";
	} catch {
		return "a";
	}
}

export default function App() {
	const s = useStore();
	const [tab, setTab] = useState<Tab>("today");
	const [signedIn, setSignedIn] = useState(true);
	const [look, setLook] = useState<"a" | "b">(savedLook);
	const [form, setForm] = useState<{ start: Draft; hint?: string } | null>(null);

	useEffect(() => {
		document.documentElement.dataset.look = look;
		try {
			localStorage.setItem("bubasha-look", look);
		} catch {
			// the choice is just not remembered
		}
	}, [look]);
	// braces matter: scrollTo returns a promise in new browsers, and an effect must not return one
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [tab]);

	const open = (start: Draft, hint?: string) => setForm({ start, hint });
	const openCategories = () => setTab("categories");
	const title = TABS.find((t) => t[0] === tab)?.[1] ?? "Kategori";

	return (
		<div className="min-h-screen bg-muted text-foreground" style={{ fontFamily: "'Inter Variable', system-ui, sans-serif" }}>
			<main className="mx-auto max-w-md space-y-4 px-4 pt-3 pb-28">
				<div className="space-y-1">
					<Seg value={look} options={LOOKS} onChange={setLook} />
					<p className="text-center text-[11px] text-muted-foreground">Prototipe · data contoh · {niceDate(TODAY)}</p>
				</div>

				{!signedIn ? (
					<form className={`${card} space-y-3`} onSubmit={(e) => { e.preventDefault(); setSignedIn(true); setTab("today"); }}>
						<h1 className="text-2xl font-bold">Bubasha</h1>
						<div><label className={label} htmlFor="email">Email</label><input id="email" type="email" className={field} /></div>
						<div><label className={label} htmlFor="pass">Kata sandi</label><input id="pass" type="password" className={field} /></div>
						<button className={`${primary} w-full`}>Masuk</button>
						<p className="text-xs text-muted-foreground">Prototipe: boleh kosong.</p>
					</form>
				) : (
					<>
						<header className="flex items-baseline justify-between px-1">
							<h1 className="text-lg font-semibold tracking-tight">{title}</h1>
							<span className="text-sm text-muted-foreground">{s.who}</span>
						</header>
						{tab === "today" && <Today s={s} open={open} goTo={setTab} />}
						{tab === "plan" && <Plan s={s} open={open} openCategories={openCategories} />}
						{tab === "history" && <History s={s} open={open} />}
						{tab === "balances" && <Balances s={s} open={open} />}
						{tab === "settings" && <Settings s={s} openCategories={openCategories} signOut={() => setSignedIn(false)} />}
						{tab === "categories" && <Categories s={s} back={() => setTab("settings")} />}
					</>
				)}
			</main>

			{signedIn && (
				<nav className="fixed inset-x-0 bottom-0 z-10 pb-[env(safe-area-inset-bottom)]">
					<div className="tabbar mx-auto flex max-w-md border-t border-border/60 bg-card shadow-lg">
						{TABS.map(([id, name, Icon]) => {
							const on = tab === id || (id === "settings" && tab === "categories");
							return (
								<button key={id} aria-current={on ? "page" : undefined} onClick={() => setTab(id)} className={`flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-medium transition ${on ? "text-primary" : "text-muted-foreground"}`}>
									<Icon size={22} weight={on ? "fill" : "regular"} />
									{name}
								</button>
							);
						})}
					</div>
				</nav>
			)}

			{form && <EntryForm s={s} start={form.start} hint={form.hint} onClose={() => setForm(null)} />}
		</div>
	);
}
