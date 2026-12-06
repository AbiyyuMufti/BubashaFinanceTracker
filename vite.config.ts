import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
// @ts-expect-error plain JS dev plugin
import uat from "./scripts/uat-plugin.mjs";
// @ts-expect-error plain JS dev plugin
import review from "./scripts/review-plugin.mjs";

// https://vite.dev/config/
export default defineConfig({
	plugins: [react(), babel({ presets: [reactCompilerPreset()] }), tailwindcss(), uat(), review()],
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
