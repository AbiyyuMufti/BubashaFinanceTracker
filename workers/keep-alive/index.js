// Daily call on each free Supabase project so it is not paused for inactivity.
// TARGETS is a Cloudflare secret: a JSON list of { "name", "url", "key" }, key being the
// project's publishable (anon) key. To add a project: give it the keep_alive() function from
// supabase/migrations/20261207000001_keep_alive.sql, then add an entry and redeploy.
export default {
	async scheduled(_event, env) {
		const targets = JSON.parse(env.TARGETS);
		const results = await Promise.allSettled(
			targets.map(async (t) => {
				const res = await fetch(`${t.url}/rest/v1/rpc/keep_alive`, { method: "POST", headers: { apikey: t.key } });
				if (!res.ok) throw new Error(`${t.name}: HTTP ${res.status}`);
				return t.name;
			}),
		);
		const failed = results.filter((r) => r.status === "rejected").map((r) => r.reason.message);
		console.log(`keep-alive: ${targets.length - failed.length}/${targets.length} ok`);
		// a thrown error marks the cron run as failed in the Cloudflare dashboard
		if (failed.length) throw new Error(failed.join("; "));
	},
};
