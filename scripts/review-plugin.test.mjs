import { describe, expect, it } from "vitest";
import { apply } from "./review-plugin.mjs";

const data = { groups: [["Lainnya", ["Jajan", "Pasar"]]], rows: [{ id: "a" }, { id: "b" }] };

describe("review answers", () => {
	it("saves, keeps the note, and takes an answer back", () => {
		const x = apply({}, data, { ids: ["a", "b"], cat: "Jajan" });
		apply(x, data, { ids: ["a"], note: "kopi" });
		expect(x).toEqual({ a: { cat: "Jajan", note: "kopi" }, b: { cat: "Jajan" } });
		apply(x, data, { ids: ["a", "b"], cat: "" });
		expect(x).toEqual({ a: { cat: "", note: "kopi" } });
	});
	it("refuses unknown entries and categories", () => {
		expect(() => apply({}, data, { ids: ["z"], cat: "Jajan" })).toThrow();
		expect(() => apply({}, data, { ids: ["a"], cat: "Nope" })).toThrow();
	});
});
