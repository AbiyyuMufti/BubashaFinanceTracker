import { expect, it } from "vitest";
import fs from "node:fs";
import { apply, empty, imageName, newRound, report, wording } from "./uat-plugin.mjs";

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

it("a new round keeps unchanged passes only", () => {
	const items = [{ id: "A01", steps: "s", expect: "e" }, { id: "A02", steps: "s", expect: "e" }, { id: "A03", steps: "s", expect: "e" }, { id: "A04", steps: "s", expect: "e" }];
	let state = apply(empty(), { round: 1, id: "A01", status: "pass", text: wording(items[0]) });
	state = apply(state, { round: 1, id: "A02", status: "fail", text: wording(items[1]) });
	state = apply(state, { round: 1, id: "A03", status: "pass", text: "old wording" });
	state = newRound(state, [{ group: "G", items }]);
	expect(state.round).toBe(2);
	expect(Object.keys(state.rounds[2])).toEqual(["A01"]);
});
