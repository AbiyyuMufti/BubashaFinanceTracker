import { useEffect, useState } from "react";
import { CameraIcon, PencilSimpleIcon, WarningCircleIcon } from "@phosphor-icons/react";
import Tesseract from "tesseract.js";
import { Button } from "../components/ui/button";
import { card, EntryRow, field, Hero, HeroStats, label, Money, Seg } from "../components/bits";
import { ACCOUNTS, idr, parseReceipt, type Store } from "../lib/finance";

export default function Today({ s }: { s: Store }) {
	const { draft, setDraft } = s;
	const [preview, setPreview] = useState("");
	const [progress, setProgress] = useState<number | null>(null); // null = not scanning
	const [err, setErr] = useState("");
	const todays = s.sorted.filter((e) => e.date === s.today);

	async function onFile(file?: File) {
		if (!file || progress !== null) return;
		setErr("");
		setProgress(0);
		URL.revokeObjectURL(preview);
		setPreview(URL.createObjectURL(file));
		try {
			const { data } = await Tesseract.recognize(file, "eng+ind", {
				logger: (m) => m.status === "recognizing text" && setProgress(m.progress),
			});
			const p = parseReceipt(data.text);
			setDraft({ ...s.blank(), ...p, account: p.account ?? s.blank().account });
			if (!p.amount) setErr("Couldn't find an amount in that image. Fill it in below.");
		} catch (e) {
			setErr("Couldn't read that image: " + String(e));
		}
		setProgress(null);
	}

	useEffect(() => {
		const h = (e: ClipboardEvent) => void onFile([...(e.clipboardData?.files ?? [])][0]);
		window.addEventListener("paste", h);
		return () => window.removeEventListener("paste", h);
	});

	const closeDraft = () => {
		setDraft(null);
		setPreview("");
		setErr("");
	};

	return (
		<>
			<Hero title="Left to spend today" value={idr(s.leftToday)} negative={s.leftToday < 0}>
				<div className="mt-5 h-1.5 overflow-hidden rounded-full bg-background/15">
					<div className={`h-full rounded-full ${s.spent > s.budget ? "bg-destructive" : "bg-primary"}`} style={{ width: `${Math.min(100, s.budget ? (s.spent / s.budget) * 100 : 0)}%` }} />
				</div>
				<div className="mt-2 flex justify-between text-xs text-background/60 tabular-nums">
					<span>{idr(s.spent)} spent</span>
					<span>{idr(s.budget)} budget</span>
				</div>
				<HeroStats
					items={[
						["Daily allowance", idr(s.allowance)],
						["Spent today", idr(s.spentToday)],
						["To payday", `${s.daysLeft} day${s.daysLeft === 1 ? "" : "s"}`],
					]}
				/>
			</Hero>

			<section className={card}>
				{!draft && progress === null && (
					<>
						<label className="flex cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-primary/40 bg-primary/5 px-4 py-8 text-center transition hover:bg-primary/10">
							<span className="grid size-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
								<CameraIcon size={24} weight="fill" />
							</span>
							<span className="font-medium">Scan a receipt or transfer</span>
							<span className="text-xs text-muted-foreground">Tap to choose a screenshot, or paste one</span>
							<input type="file" accept="image/*" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
						</label>
						<Button variant="ghost" className="mt-3 w-full" onClick={() => setDraft(s.blank())}>
							<PencilSimpleIcon /> Type it in
						</Button>
						{err && <p className="mt-3 text-sm text-destructive">{err}</p>}
					</>
				)}

				{progress !== null && (
					<div className="flex items-center gap-4">
						{preview && <img src={preview} alt="" className="size-20 rounded-xl object-cover" />}
						<div className="flex-1">
							<div className="text-sm font-medium">Reading image… {Math.round(progress * 100)}%</div>
							<div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
								<div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress * 100}%` }} />
							</div>
							<div className="mt-1 text-xs text-muted-foreground">The first scan downloads language data and takes longer.</div>
						</div>
					</div>
				)}

				{draft && progress === null && (
					<form
						className="space-y-3"
						onSubmit={(e) => {
							e.preventDefault();
							s.addEntry(draft);
							closeDraft();
						}}
					>
						<div className="flex items-start gap-3">
							{preview && (
								<a href={preview} target="_blank" rel="noreferrer">
									<img src={preview} alt="Scanned image" className="size-20 rounded-xl object-cover" />
								</a>
							)}
							<div className="flex-1">
								<label className={label} htmlFor="amount">Amount (Rp)</label>
								<Money id="amount" className="py-3 text-2xl font-semibold" value={draft.amount} onChange={(amount) => setDraft({ ...draft, amount })} />
							</div>
						</div>
						{err && (
							<p className="flex items-center gap-1.5 text-sm text-amber-700">
								<WarningCircleIcon size={16} /> {err}
							</p>
						)}
						<Seg value={draft.kind} options={["expense", "income"] as const} onChange={(kind) => setDraft({ ...draft, kind })} />
						<Seg value={draft.account} options={ACCOUNTS} onChange={(account) => setDraft({ ...draft, account })} />
						<div>
							<label className={label} htmlFor="desc">What was it?</label>
							<input id="desc" className={field} placeholder="e.g. Lunch, Grab, Indomaret" value={draft.desc} onChange={(e) => setDraft({ ...draft, desc: e.target.value })} />
						</div>
						<div>
							<label className={label} htmlFor="date">Date</label>
							<input id="date" type="date" className={field} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
						</div>
						<div className="flex gap-2 pt-1">
							<Button type="button" variant="outline" size="lg" className="flex-1" onClick={closeDraft}>Cancel</Button>
							<Button type="submit" size="lg" className="flex-1" disabled={!draft.amount}>Save entry</Button>
						</div>
					</form>
				)}
			</section>

			<section className={card}>
				<div className="flex items-baseline justify-between">
					<h2 className="font-semibold">Today</h2>
					<button className="text-sm font-medium text-primary" onClick={() => s.setTab("history")}>All history</button>
				</div>
				{!todays.length && <p className="mt-2 text-sm text-muted-foreground">Nothing entered today.</p>}
				{todays.map((e) => <EntryRow key={e.id} e={e} onDelete={() => s.removeEntry(e.id)} />)}
			</section>
		</>
	);
}
