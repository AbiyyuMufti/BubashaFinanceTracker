// Numbers follow the test scenarios in docs/REQUIREMENTS.md section 5.
import { describe, expect, it, vi } from "vitest";
import { balance, checkGap, dayResult, defaultMonth, explainGap, fillPlan, fixedLines, limits, monthSummary, simulate, type Book, type Entry } from "./budget";
import { iso } from "./finance";

const DEC = "2026-12";
const JAN = "2027-01";

const spend = (amount: number, extra: Partial<Entry> = {}): Entry => ({ date: "2026-12-01", month: DEC, kind: "expense", amount, account: "daily", ...extra });
const income = (amount: number, extra: Partial<Entry> = {}): Entry => spend(amount, { kind: "income", ...extra });

// salary 10.000.000, fixed plan 6.000.000 -> spending money 4.000.000
const book = (entries: Entry[] = [], completed = false): Book => ({
	firstMonth: DEC,
	items: [
		{ id: "bensin", type: "fixed" },
		{ id: "bills", type: "fixed" },
		{ id: "jajan", type: "daily" },
		{ id: "gaji", type: "income" },
		{ id: "side", type: "income" },
	],
	plan: [
		{ month: DEC, item: "bensin", planned: 1_000_000, completed },
		{ month: DEC, item: "bills", planned: 5_000_000 },
		{ month: DEC, item: "gaji", planned: 9_000_000 },
		{ month: DEC, item: "side", planned: 1_000_000 },
	],
	entries,
});

const money = (b: Book, today = "2026-12-01") => monthSummary(b, DEC, today).spendingMoney;
// bills fully paid, so ending the month releases nothing unexpected
const bills = spend(5_000_000, { item: "bills" });

describe("limits", () => {
	it("1: nothing spent", () => {
		expect(limits(book(), "2026-12-01")).toEqual({ todayLimit: 129_032, leftToday: 129_032, weekLimit: 774_193, leftWeek: 774_193, leftMonth: 4_000_000 });
	});
	it("2: overspending today lowers tomorrow", () => {
		const b = book([spend(200_000)]);
		expect(limits(b, "2026-12-01").leftToday).toBe(-70_968);
		expect(limits(b, "2026-12-02").todayLimit).toBe(126_666);
		expect(limits(b, "2026-12-02").leftWeek).toBe(574_193);
	});
	it("a past day keeps its own limit after later spending", () => {
		const b = book([spend(200_000), spend(50_000, { date: "2026-12-02" })]);
		expect(dayResult(b, "2026-12-01")).toEqual({ limit: 129_032, spent: 200_000, left: -70_968 });
		expect(dayResult(b, "2026-12-02")).toEqual({ limit: 126_666, spent: 50_000, left: 76_666 });
	});
	it("a new week and a short last week", () => {
		const b = book([spend(1_000_000)]);
		expect(limits(b, "2026-12-07").weekLimit).toBe(840_000); // 3.000.000 x 7 / 25 days
		expect(limits(b, "2026-12-31").weekLimit).toBe(3_000_000); // Mon 28 to Thu 31 is all that is left
	});
});

describe("fixed items", () => {
	const bensin = (amount: number) => spend(amount, { item: "bensin" });
	it("3: paying inside the plan changes nothing", () => expect(money(book([bensin(600_000)]))).toBe(4_000_000));
	it("4: overpaying comes out at once", () => expect(money(book([bensin(600_000), bensin(500_000)]))).toBe(3_900_000));
	it("5: complete releases the rest", () => expect(money(book([bensin(900_000)], true))).toBe(4_100_000));
	it("shows what is still reserved", () => expect(fixedLines(book([bensin(600_000)]), DEC, "2026-12-05")[0].remaining).toBe(400_000));
	it("a transfer to savings pays the item", () => {
		const b = book([spend(1_000_000, { kind: "transfer", toAccount: "savings", item: "bensin" })]);
		expect(fixedLines(b, DEC, "2026-12-05")[0].paid).toBe(1_000_000);
		expect(money(b)).toBe(4_000_000);
	});
	it("the month ending completes every item", () => expect(money(book([bensin(900_000), bills]), "2027-01-01")).toBe(4_100_000));
});

describe("between months", () => {
	const monthEnd = (spent: number) => book([bills, spend(1_000_000, { item: "bensin" }), spend(spent)]);
	const january = (b: Book) => monthSummary(b, JAN, "2027-01-01");
	it("6: overspending is borrowed from next month", () => {
		expect(monthSummary(monthEnd(4_500_000), DEC, "2027-01-01").left).toBe(-500_000);
		expect(january(monthEnd(4_500_000)).carriedIn).toBe(-500_000);
	});
	it("7: leftover carries forward", () => expect(january(monthEnd(3_700_000)).carriedIn).toBe(300_000));
	it("carries nothing into the first month", () => {
		expect(monthSummary({ ...monthEnd(4_500_000), firstMonth: JAN }, JAN, "2027-01-01").carriedIn).toBe(0);
	});
	it("8: late salary belongs to next month", () => {
		expect(defaultMonth("2026-12-28", true)).toBe(JAN);
		expect(defaultMonth("2026-12-28")).toBe(DEC);
		expect(money(book([income(9_000_000, { date: "2026-12-28", month: JAN, item: "gaji" })]))).toBe(4_000_000);
	});
	it("17: a received source replaces only its own plan", () => expect(money(book([income(9_500_000, { item: "gaji" })]))).toBe(4_500_000));
});

describe("accounts and other money", () => {
	it("9: a transfer moves balances only", () => {
		const t = spend(250_000, { kind: "transfer", toAccount: "cash" });
		expect([balance([t], "daily", 1_000_000), balance([t], "cash", 0)]).toEqual([750_000, 250_000]);
		expect(money(book([t]))).toBe(4_000_000);
		expect(limits(book([t]), "2026-12-01").leftMonth).toBe(4_000_000);
	});
	it("10: paid with personal money", () => {
		const daily = book([spend(100_000, { account: null, personal: true, item: "jajan" })]);
		expect(limits(daily, "2026-12-01").leftMonth).toBe(4_000_000);
		expect(monthSummary(daily, DEC, "2026-12-01").personalHelp).toBe(100_000);
		const fixed = book([spend(100_000, { account: null, personal: true, item: "bensin" })]);
		expect(fixedLines(fixed, DEC, "2026-12-01")[0].paid).toBe(100_000);
		expect(money(fixed)).toBe(4_000_000);
	});
	it("a rescue transfer from personal money raises spending money", () => {
		const b = book([income(200_000, { personal: true })]);
		expect(money(b)).toBe(4_200_000);
		expect(monthSummary(b, DEC, "2026-12-01").personalHelp).toBe(200_000);
	});
	it("11: extra income counts only when ticked", () => {
		expect(money(book([income(500_000)]))).toBe(4_000_000);
		expect(money(book([income(500_000, { addToDaily: true })]))).toBe(4_500_000);
	});
	it("12: gap against the bank app", () => expect(checkGap([], "daily", 1_000_000, 950_000)).toBe(-50_000));
	it("12b: an open gap counts as spending until real entries explain it", () => {
		const gap = spend(50_000, { unexplained: true });
		expect(limits(book([gap]), "2026-12-01").leftMonth).toBe(3_950_000);
		expect(checkGap([gap], "daily", 1_000_000, 940_000)).toBe(-60_000); // a new check replaces the old gap
		const partly = explainGap([gap], spend(30_000, { item: "jajan" }));
		expect(partly.find((e) => e.unexplained)?.amount).toBe(20_000);
		expect(balance(partly, "daily", 1_000_000)).toBe(950_000);
		expect(explainGap(partly, spend(20_000, { item: "jajan" })).some((e) => e.unexplained)).toBe(false);
		expect(explainGap([gap], spend(10_000, { account: "cash" }))).toHaveLength(2); // other accounts leave it alone
	});
	it("16: 00:30 in Jakarta is that day", () => {
		vi.stubEnv("TZ", "Asia/Jakarta");
		expect(iso(new Date("2026-12-01T00:30:00+07:00"))).toBe("2026-12-01");
	});
});

describe("plan and simulation", () => {
	it("a new month copies the last plan, without completions", () => {
		const plan = fillPlan([{ month: DEC, item: "bensin", planned: 1_000_000, completed: true }], DEC, "2027-02");
		expect(plan.filter((p) => p.month === "2027-02")).toEqual([{ month: "2027-02", item: "bensin", planned: 1_000_000 }]);
	});
	it("18: simulating a purchase saves nothing", () => {
		const b = book();
		const { after } = simulate(b, "2026-12-01", 200_000);
		expect(after).toMatchObject({ leftToday: -70_968, leftWeek: 574_193, leftMonth: 3_800_000, tomorrowLimit: 126_666 });
		expect(b.entries).toEqual([]);
	});
});
