// UAT checklist at /uat, only on the local dev server (never in a build).
// Results and screenshots are written to uat/ (git-ignored).
import fs from "node:fs";
import path from "node:path";

const TYPES = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic" };
const MAX_IMAGE = 10 * 1024 * 1024;
const STATUSES = ["", "pass", "fail", "skip"];

export const empty = () => ({ round: 1, rounds: { 1: {} } });

// every change names one scenario, so the phone and the laptop do not overwrite each other
export function apply(state, { round, id, status, note, image, text }) {
	const items = (state.rounds[round] ??= {});
	const item = (items[id] ??= { status: "", note: "", images: [] });
	if (STATUSES.includes(status)) {
		item.status = status;
		item.text = text; // the wording that was checked, so a later change to it asks for a re-test
	}
	if (typeof note === "string") item.note = note.slice(0, 2000);
	if (image) item.images.push(image);
	return state;
}

export const wording = (x) => x.steps + "\n" + x.expect;

// a new round keeps the last round's passes whose wording is unchanged; fails, skips, new and reworded checks start empty
export function newRound(state, scenarios) {
	const last = state.rounds[state.round] ?? {};
	const round = Math.max(...Object.keys(state.rounds).map(Number)) + 1;
	const items = {};
	for (const x of scenarios.flatMap((g) => g.items)) {
		const r = last[x.id];
		if (r?.status === "pass" && r.text === wording(x)) items[x.id] = { status: "pass", note: "", images: [], text: r.text };
	}
	state.round = round;
	state.rounds[round] = items;
	return state;
}

export const imageName = (round, id, taken, ext) => `R${round}-${id}-${taken + 1}.${ext}`;

export function report(state, scenarios) {
	const items = state.rounds[state.round] ?? {};
	const all = scenarios.flatMap((g) => g.items);
	const count = (s) => all.filter((x) => (items[x.id]?.status ?? "") === s).length;
	const lines = [`# Hasil UAT, ronde ${state.round}`, `Pass ${count("pass")} · Fail ${count("fail")} · Skip ${count("skip")} · Belum ${count("")} (dari ${all.length})`];
	for (const x of all) {
		const r = items[x.id];
		if (!r || (r.status === "pass" && !r.note && !r.images.length) || (!r.status && !r.note && !r.images.length)) continue;
		lines.push("", `## ${x.id} [${(r.status || "belum").toUpperCase()}] ${x.title}`, `Harapan: ${x.expect}`);
		if (r.note) lines.push(`Catatan: ${r.note}`);
		if (r.images.length) lines.push(`Gambar: ${r.images.map((i) => "uat/images/" + i).join(", ")}`);
	}
	return lines.join("\n") + "\n";
}

function body(req, limit) {
	return new Promise((resolve, reject) => {
		const parts = [];
		let size = 0;
		req.on("data", (c) => {
			size += c.length;
			if (size > limit) reject(new Error("too large"));
			else parts.push(c);
		});
		req.on("end", () => resolve(Buffer.concat(parts)));
		req.on("error", reject);
	});
}

export default function uat() {
	return {
		name: "uat",
		apply: "serve",
		configureServer(server) {
			const root = server.config.root;
			const docs = path.join(root, "docs", "uat");
			const out = path.join(root, "uat");
			const images = path.join(out, "images");
			const results = path.join(out, "results.json");
			const scenarios = () => JSON.parse(fs.readFileSync(path.join(docs, "scenarios.json"), "utf8"));
			// a broken results file must stop the request, not be silently replaced by an empty one
			const read = () => (fs.existsSync(results) ? JSON.parse(fs.readFileSync(results, "utf8")) : empty());
			const write = (state) => {
				fs.mkdirSync(images, { recursive: true });
				fs.writeFileSync(results, JSON.stringify(state, null, "\t"));
				fs.writeFileSync(path.join(out, "results.md"), report(state, scenarios()));
			};
			const known = (id) => scenarios().some((g) => g.items.some((x) => x.id === id));
			// print the checklist address for the phone next to Vite's own addresses
			const printUrls = server.printUrls;
			server.printUrls = () => {
				printUrls();
				for (const url of server.resolvedUrls?.network ?? []) server.config.logger.info(`  ➜  UAT:     ${url}uat`);
			};

			server.middlewares.use("/uat", async (req, res, next) => {
				const url = new URL(req.url, "http://x");
				const send = (code, data, type = "application/json") => {
					res.writeHead(code, { "Content-Type": type, "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" });
					res.end(type === "application/json" ? JSON.stringify(data) : data);
				};
				try {
					if (req.method === "GET") {
						if (url.pathname === "/") return send(200, fs.readFileSync(path.join(docs, "index.html")), "text/html; charset=utf-8");
						if (url.pathname === "/data") return send(200, { scenarios: scenarios(), state: read() });
						if (url.pathname === "/report") return send(200, report(read(), scenarios()), "text/plain; charset=utf-8");
						const file = /^\/images\/(R\d+-[A-Z]\d{2}-\d+\.(jpg|png|webp|heic))$/.exec(url.pathname);
						if (file && fs.existsSync(path.join(images, file[1]))) return send(200, fs.readFileSync(path.join(images, file[1])), file[2] === "jpg" ? "image/jpeg" : "image/" + file[2]);
						return send(404, { error: "not found" });
					}
					// writes come only from the UAT page itself, not from another site open in the browser
					if (req.method !== "POST" || req.headers["x-uat"] !== "1") return send(403, { error: "forbidden" });
					const state = read();
					if (url.pathname === "/round") {
						newRound(state, scenarios());
					} else if (url.pathname === "/item") {
						const change = JSON.parse((await body(req, 64 * 1024)).toString("utf8"));
						if (!known(change.id)) return send(400, { error: "unknown scenario" });
						const x = scenarios().flatMap((g) => g.items).find((i) => i.id === change.id);
						apply(state, { round: state.round, id: change.id, status: change.status, note: change.note, text: wording(x) });
					} else if (url.pathname === "/image") {
						const id = url.searchParams.get("id");
						const ext = TYPES[req.headers["content-type"]];
						if (!known(id) || !ext) return send(400, { error: "only jpg, png, webp or heic images" });
						const data = await body(req, MAX_IMAGE);
						fs.mkdirSync(images, { recursive: true });
						// read again: the upload may have taken a while
						const now = read();
						let n = now.rounds[now.round]?.[id]?.images.length ?? 0;
						while (fs.existsSync(path.join(images, imageName(now.round, id, n, ext)))) n++;
						const name = imageName(now.round, id, n, ext);
						fs.writeFileSync(path.join(images, name), data, { flag: "wx" });
						write(apply(now, { round: now.round, id, image: name }));
						return send(200, now);
					} else return next();
					write(state);
					return send(200, state);
				} catch (e) {
					return send(e.message === "too large" ? 413 : 500, { error: e.message });
				}
			});
		},
	};
}
