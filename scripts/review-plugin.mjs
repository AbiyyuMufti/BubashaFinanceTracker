// Temporary data review at /review, only on the local dev server (never in a build).
// Reads and writes private/ (git-ignored); the page itself holds no data.
import fs from "node:fs";
import path from "node:path";

// answers: id -> { cat, note }. An empty cat takes the answer back.
export function apply(answers, data, { ids, cat, note }) {
	const known = new Set(data.rows.map((r) => r.id));
	const cats = data.groups.flatMap((g) => g[1]);
	if (!Array.isArray(ids) || !ids.length || !ids.every((id) => known.has(id))) throw new Error("unknown entry");
	if (cat !== undefined && cat !== "" && !cats.includes(cat)) throw new Error("unknown category");
	for (const id of ids) {
		const a = { ...answers[id] };
		if (cat !== undefined) a.cat = cat;
		if (typeof note === "string") a.note = note.slice(0, 500);
		if (a.cat || a.note) answers[id] = a;
		else delete answers[id];
	}
	return answers;
}

export default function review() {
	return {
		name: "review",
		apply: "serve",
		configureServer(server) {
			const root = server.config.root;
			const file = (name) => path.join(root, "private", name);
			const data = () => JSON.parse(fs.readFileSync(file("review-data.json"), "utf8"));
			// a broken answers file must stop the request, not be silently replaced by an empty one
			const answers = () => (fs.existsSync(file("review-answers.json")) ? JSON.parse(fs.readFileSync(file("review-answers.json"), "utf8")) : {});

			server.middlewares.use("/review", (req, res, next) => {
				const send = (code, body, type = "application/json") => {
					res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
					res.end(type === "application/json" ? JSON.stringify(body) : body);
				};
				const { pathname } = new URL(req.url, "http://x");
				const fail = (e) => send(400, { error: e.message });
				try {
					if (req.method === "GET" && pathname === "/") return send(200, fs.readFileSync(path.join(root, "docs", "review", "index.html")), "text/html; charset=utf-8");
					if (req.method === "GET" && pathname === "/data") return send(200, { ...data(), answers: answers() });
					if (req.method !== "POST" || pathname !== "/answer") return next();
					// writes come only from the review page, not from another site open in the browser
					if (req.headers["x-review"] !== "1") return send(403, { error: "forbidden" });
					let text = "";
					req.setEncoding("utf8");
					req.on("data", (c) => {
						text += c;
						if (text.length > 256 * 1024) req.destroy();
					});
					req.on("end", () => {
						try {
							const next = apply(answers(), data(), JSON.parse(text));
							fs.writeFileSync(file("review-answers.tmp"), JSON.stringify(next, null, "\t"));
							fs.renameSync(file("review-answers.tmp"), file("review-answers.json"));
							send(200, next);
						} catch (e) {
							fail(e);
						}
					});
				} catch (e) {
					fail(e);
				}
			});
		},
	};
}
