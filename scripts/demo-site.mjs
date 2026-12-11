// Builds the demo site into dist-demo/: the whole app on invented data (src/lib/demo.ts), no sign-in, nothing saved.
// Deploy it as its own Cloudflare site, never over the real app (see docs/handovers):
//   npx wrangler deploy --assets dist-demo --name bubasha-demo --compatibility-date 2026-12-01
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { build } from "vite";

process.env.VITE_PROTOTYPE_PAGE = "1";
process.env.VITE_DEMO = "1";
// process.env wins over .env, so the real project address, key and login emails never reach the demo files
Object.assign(process.env, { VITE_SUPABASE_URL: "https://demo.invalid", VITE_SUPABASE_PUBLISHABLE_KEY: "demo", VITE_LOGIN_HUSBAND: "demo@demo.invalid", VITE_LOGIN_WIFE: "demo@demo.invalid" });
await build({ logLevel: "warn", build: { outDir: "dist-demo", emptyOutDir: true } });

// safety check: none of the real .env values may appear in the built files
const secrets = existsSync(".env") ? readFileSync(".env", "utf8").split("\n").map((l) => l.split("=").slice(1).join("=").trim().replace(/^["']|["']$/g, "")).filter((v) => v.length > 6) : [];
const files = (dir) => readdirSync(dir).flatMap((f) => (statSync(`${dir}/${f}`).isDirectory() ? files(`${dir}/${f}`) : [`${dir}/${f}`]));
for (const f of files("dist-demo").filter((f) => /\.(js|css|html|json|webmanifest)$/.test(f))) {
	const text = readFileSync(f, "utf8");
	const hit = secrets.find((v) => text.includes(v));
	if (hit) throw new Error(`Real value from .env found in ${f}: demo not safe to publish`);
}
console.log("dist-demo/ written, no .env value inside");
