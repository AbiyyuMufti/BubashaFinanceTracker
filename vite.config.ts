import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import fs from "fs";
import path from "path";
import type { Plugin } from "vite";
// @ts-expect-error plain JS dev plugin
import uat from "./scripts/uat-plugin.mjs";
// @ts-expect-error plain JS dev plugin
import review from "./scripts/review-plugin.mjs";

// the sample preview can show private/preview.json (real figures, git-ignored), but only on this laptop, never over Wi-Fi
const previewData: Plugin = {
	name: "preview-data",
	apply: "serve",
	configureServer(server) {
		server.middlewares.use("/preview-data.json", (req, res) => {
			const file = path.resolve(__dirname, "private/preview.json");
			const local = ["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "");
			res.statusCode = local && fs.existsSync(file) ? 200 : 404;
			res.setHeader("Content-Type", "application/json");
			res.end(res.statusCode === 200 ? fs.readFileSync(file) : "null");
		});
	},
};

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss(), uat(), review(), previewData],
	server: {
		// the dev server is open to the Wi-Fi: never hand out private files from the project folder
		fs: { deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/downloads/**", "**/private/**", "**/uat/results*"] },
		watch: { ignored: ["**/uat/results*", "**/uat/images/**"] },
	},
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src")
		}
	}
});
