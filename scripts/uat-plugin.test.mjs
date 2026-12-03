import { expect, it } from "vitest";
import fs from "node:fs";
import { apply, empty, imageName, report } from "./uat-plugin.mjs";

const scenarios = JSON.parse(fs.readFileSync("docs/uat/scenarios.json", "utf8"));

it("scenario ids are unique and well formed", () => {
	const ids = scenarios.flatMap((g) => g.items.map((x) => x.id));
	expect(new Set(ids).size).toBe(ids.length);
	expect(ids.every((id) => /^[A-Z]\d{2}$/.test(id))).toBe(true);
});

it("reports failures with note and image, and keeps clean passes out", () => {
	let state = apply(empty(), { round: 1, id: "H01", status: "pass" });
	state = apply(state, { round: 1, id: "H02", status: "fail", note: "angka salah" });
	state = apply(state, { round: 1, id: "H02", image: imageName(1, "H02", 0, "jpg") });
	const text = report(state, scenarios);
	expect(text).toContain("Pass 1 · Fail 1");
	expect(text).toContain("## H02 [FAIL]");
	expect(text).toContain("uat/images/R1-H02-1.jpg");
	expect(text).not.toContain("## H01");
});
