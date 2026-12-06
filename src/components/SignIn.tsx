// Two buttons instead of an email field (client's choice). The emails come from .env, not the repo.
import { useState } from "react";
import { supabase } from "../lib/supabase";
import { PEOPLE, type Person, type Store } from "../lib/store";
import { card, field, label, Logo, primary, Seg } from "./bits";

const EMAILS: Record<Person, string> = { Suami: import.meta.env.VITE_LOGIN_HUSBAND, Istri: import.meta.env.VITE_LOGIN_WIFE };

export default function SignIn({ s }: { s: Store }) {
	const [who, setWho] = useState<Person>(s.who);
	const [password, setPassword] = useState("");
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);

	const submit = async (e: { preventDefault: () => void }) => {
		e.preventDefault();
		setBusy(true);
		setError("");
		const { error } = await supabase.auth.signInWithPassword({ email: EMAILS[who], password });
		setBusy(false);
		// success is picked up by App's auth listener
		if (!error) return s.rememberWho(who);
		setError(error.code === "invalid_credentials" ? "Kata sandi salah." : "Tidak bisa masuk. Periksa internet lalu coba lagi.");
	};

	return (
		<form className={`${card} space-y-3 py-5`} onSubmit={submit}>
			<div className="flex items-center gap-2"><Logo /><h1 className="text-2xl font-extrabold tracking-tight">Bubasha</h1></div>
			<Seg value={who} options={PEOPLE.map((p) => [p, s.name(p)] as const)} onChange={(p) => { setWho(p); setError(""); }} />
			{/* lets password managers save one password per person */}
			<input type="email" autoComplete="username" value={EMAILS[who] ?? ""} readOnly hidden />
			<div>
				<label className={label} htmlFor="pass">Kata sandi</label>
				<input id="pass" type="password" autoComplete="current-password" required className={field} value={password} onChange={(e) => setPassword(e.target.value)} />
			</div>
			{error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
			<button className={`${primary} w-full`} disabled={busy}>{busy ? "Memeriksa…" : "Masuk"}</button>
		</form>
	);
}
