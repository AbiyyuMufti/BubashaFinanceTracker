// Builds the prototype into one HTML file (dist/prototype.html) that can be published and opened on a phone.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { build } from "vite";

process.env.VITE_PROTOTYPE_PAGE = "1";
await build({ logLevel: "warn", build: { outDir: "dist/page", assetsInlineLimit: 10_000_000 } });

const dir = "dist/page/assets";
const read = (ext) => readdirSync(dir).filter((f) => f.endsWith(ext)).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n");
const js = read(".js").replaceAll("</script", "<\\/script");
writeFileSync(
	"dist/prototype.html",
	`<meta charset="utf-8">\n<title>Bubasha prototype</title>\n<style>:root{color-scheme:light}${read(".css")}</style>\n<div id="root"></div>\n<script type="module">${js}</script>\n`,
);
console.log("dist/prototype.html written");
