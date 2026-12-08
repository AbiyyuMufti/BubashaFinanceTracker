// Numbers follow the test scenarios in docs/REQUIREMENTS.md section 5.
import { describe, expect, it, vi } from "vitest";
import { assetTrend, balance, checkGap, openGaps, dayResult, defaultMonth, fillPlan, fixedLines, freeGrams, fundCash, fundCollected, fundGrams, fundHistory, fundLines, fundPlan, fundTrend, isDone, limits, monthSummary, planAhead, planExpired, projection, simulate, type Allocation, type Book, type Entry, type Fund, type GoldLot } from "./budget";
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
		expect(limits(book(), "2026-12-01")).toEqual({ todayLimit: 129_032, leftToday: 129_032, weekLimit: 774_193, spentWeek: 0, leftWeek: 774_193, leftMonth: 4_000_000 });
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
	const toDaily = (b: Book): Book => ({ ...b, plan: b.plan.map((p) => (p.item === "bensin" ? { ...p, surplusTo: "daily" as const } : p)) });
	it("5: finishing keeps the Hemat aside until it is moved into Uang Harian", () => {
		expect(money(book([bensin(900_000)], true))).toBe(4_000_000);
		expect(monthSummary(book([bensin(900_000)], true), DEC, "2026-12-01").hemat).toBe(100_000);
		expect(money(toDaily(book([bensin(900_000)], true)))).toBe(4_100_000);
	});
	it("Hemat first covers an item that went Lebih", () => {
		const b = book([bensin(900_000), spend(120_000, { item: "bills" }), bills], true);
		expect(monthSummary(b, DEC, "2026-12-01")).toMatchObject({ hemat: 0 }); // 100.000 Hemat covers 120.000 over, 20.000 comes out of Uang Harian
		expect(money(b)).toBe(3_980_000);
	});
	it("shows what is still reserved", () => expect(fixedLines(book([bensin(600_000)]), DEC, "2026-12-05")[0].remaining).toBe(400_000));
	it("a transfer to savings pays the item", () => {
		const b = book([spend(1_000_000, { kind: "transfer", toAccount: "savings", item: "bensin" })]);
		expect(fixedLines(b, DEC, "2026-12-05")[0].paid).toBe(1_000_000);
		expect(money(b)).toBe(4_000_000);
	});
	it("the month ending completes every item, Hemat still waits", () => {
		expect(money(book([bensin(900_000), bills]), "2027-01-01")).toBe(4_000_000);
		expect(monthSummary(book([bensin(900_000), bills]), DEC, "2027-01-01").hemat).toBe(100_000);
	});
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
	it("12: gap against the bank app", () => expect(checkGap([], 1_000_000, { account: "daily", date: "2026-12-01", actual: 950_000 })).toBe(-50_000));
	describe("12b: the gap is worked out from the entries before the check", () => {
		const check = { account: "daily", date: "2026-12-07", actual: 900_000, at: "2026-12-07T09:00:00Z" };
		const gaps = (es: Entry[]) => openGaps(es, { daily: 1_000_000 }, [check]);
		const at = (recorded: string) => ({ date: "2026-12-07", recorded });
		it("an outgoing gap counts as spending on the check's day", () => {
			const [gap] = gaps([]);
			expect(gap).toMatchObject({ kind: "expense", amount: 100_000, date: "2026-12-07", unexplained: true });
			expect(limits(book([gap]), "2026-12-07").leftMonth).toBe(3_900_000);
		});
		it("an entry dated earlier explains it, even when recorded after the check", () => {
			expect(gaps([spend(30_000, { recorded: "2026-12-08T10:00:00Z" })])[0].amount).toBe(70_000);
			expect(gaps([spend(100_000, { recorded: "2026-12-08T10:00:00Z" })])).toEqual([]);
		});
		it("editing an entry moves the gap with it (no frozen number)", () => {
			const wrongAccount = spend(97_501, { account: "other" });
			expect(gaps([wrongAccount])[0].amount).toBe(100_000);
			expect(gaps([{ ...wrongAccount, account: "daily" }])[0].amount).toBe(2_499);
			expect(gaps([spend(74_182), spend(25_818)])).toEqual([]);
			expect(gaps([spend(70_000), spend(25_818)])[0].amount).toBe(4_182); // lowered by edit: the gap comes back
		});
		it("on the check's day: saved before counts, saved after does not, unless marked as before", () => {
			expect(gaps([spend(100_000, at("2026-12-07T08:00:00Z"))])).toEqual([]);
			expect(gaps([spend(100_000, at("2026-12-07T20:00:00Z"))])[0].amount).toBe(100_000);
			expect(gaps([spend(100_000, { ...at("2026-12-07T20:00:00Z"), beforeCheck: true })])).toEqual([]);
			expect(gaps([spend(100_000, { date: "2026-12-08" })])[0].amount).toBe(100_000); // a later day never counts
		});
		it("money found in the bank is an incoming gap; other accounts and transfers are kept apart", () => {
			expect(gaps([spend(150_000)])[0]).toMatchObject({ kind: "income", amount: 50_000 });
			expect(gaps([spend(100_000, { account: "cash" })])[0].amount).toBe(100_000);
			expect(gaps([spend(100_000, { kind: "transfer", toAccount: "cash" })])).toEqual([]);
		});
	});
	it("16: 00:30 in Jakarta is that day", () => {
		vi.stubEnv("TZ", "Asia/Jakarta");
		expect(iso(new Date("2026-12-01T00:30:00+07:00"))).toBe("2026-12-01");
	});
});

describe("projection", () => {
	// 4 finished days at 250.000 each, day 5 of 31
	it("counts today as still to come in the morning", () => expect(projection(1_000_000, 0, 4_000_000, 5, 31)).toEqual({ end: 7_750_000, outDay: 16 }));
	it("uses the pace for today while today is under it", () => expect(projection(1_100_000, 100_000, 4_000_000, 5, 31)).toEqual({ end: 7_750_000, outDay: 16 }));
	it("uses what today really cost once it is over the pace", () => expect(projection(1_600_000, 600_000, 4_000_000, 5, 31)).toEqual({ end: 8_100_000, outDay: 15 }));
	it("is safe under it", () => expect(projection(270_000, 0, 4_000_000, 10, 31)).toEqual({ end: 930_000, outDay: null }));
	it("runs out today when today alone goes past the money", () => expect(projection(4_500_000, 3_600_000, 4_000_000, 5, 31)).toEqual({ end: 10_350_000, outDay: 5 }));
});

describe("rencana belanja", () => {
	const row = (date: string, amount: number) => ({ date, amount, note: "" });
	it("adds rows on top of a usual day and ignores past ones", () => {
		const r = planAhead(1_000_000, 100_000, "2026-12-29", 100_000, [row("2026-12-29", 999_000), row("2026-12-31", 750_000)]);
		expect(r.points).toEqual([
			{ day: 30, limit: 450_000, extra: 0, total: 200_000, base: 200_000 },
			{ day: 31, limit: 800_000, extra: 750_000, total: 1_050_000, base: 300_000 },
		]);
		expect([r.end, r.outDay]).toEqual([1_050_000, 31]);
		expect(r.safe).toBe(75_000); // (1.000.000 - 100.000 - 750.000) over 2 days
	});
	it("drops a saved plan one month after its last date", () => {
		expect(planExpired([row("2026-12-14", 1)], "2027-01-14")).toBe(false);
		expect(planExpired([row("2026-12-14", 1)], "2027-01-15")).toBe(true);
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

describe("isDone", () => {
	it("paid exactly the plan is done without marking", () => expect(isDone({ paid: 294_000, planned: 294_000, completed: false })).toBe(true));
	it("paid over the plan stays open until marked", () => expect(isDone({ paid: 1_150_000, planned: 1_000_000, completed: false })).toBe(false));
	it("marked done stays done when over", () => expect(isDone({ paid: 1_150_000, planned: 1_000_000, completed: true })).toBe(true));
	it("nothing planned and nothing paid is not done", () => expect(isDone({ paid: 0, planned: 0, completed: false })).toBe(false));
});

describe("Dana Tahunan", () => {
	// a 3.000.000 tax due in March, 750.000 already gathered: 2.250.000 over Dec, Jan, Feb
	const pajak: Fund = { id: "pajak", name: "Pajak Kendaraan", target: 3_000_000, due: "2027-03-25", starting: 750_000 };
	const withFund = (entries: Entry[], allocations: Allocation[] = [], funds: Fund[] = [pajak]): Book => ({ ...book(entries), funds, savings: ["tabungan"], allocations });
	const bill = (amount: number) => spend(amount, { account: "tabungan", fund: "pajak", item: "jajan" });

	it("advises what is missing spread over the months before the bill", () => {
		expect(fundLines(withFund([]), DEC)[0]).toMatchObject({ advice: 750_000, allocated: 0, done: false });
	});
	it("is advice only: Uang Harian stays income minus Biaya Wajib", () => {
		expect(money(withFund([], [{ fund: "pajak", date: "2026-12-02", amount: 750_000 }]))).toBe(4_000_000);
		expect(fundLines(withFund([], [{ fund: "pajak", date: "2026-12-02", amount: 750_000 }]), DEC)[0]).toMatchObject({ allocated: 750_000, done: true });
	});
	it("a month without allocation raises the advice for the next ones", () => {
		expect(fundLines(withFund([]), JAN)[0].advice).toBe(1_125_000);
	});
	it("paying the bill from the fund leaves Uang Harian alone", () => {
		expect(money(withFund([bill(3_000_000)]))).toBe(money(withFund([])));
		expect(limits(withFund([bill(3_000_000)]), "2026-12-01").leftToday).toBe(limits(withFund([]), "2026-12-01").leftToday);
	});
	it("a bill bigger than the fund empties it, never below zero", () => {
		expect(fundCollected(withFund([bill(3_500_000)]), pajak)).toBe(0);
	});
	it("an allocation on the bill's day counts before the bill", () => {
		const b = withFund([bill(1_000_000)], [{ fund: "pajak", date: "2026-12-01", amount: 500_000 }]);
		expect(fundCash(b, pajak)).toBe(250_000);
	});
	it("a negative allocation gives money back to free savings", () => {
		expect(fundCash(withFund([], [{ fund: "pajak", date: "2026-12-01", amount: -250_000 }]), pajak)).toBe(500_000);
	});
	it("in the bill's month a full fund asks nothing more; a short one asks what is missing", () => {
		const full = withFund([], [{ fund: "pajak", date: "2027-01-05", amount: 2_250_000 }]);
		expect(fundLines(full, "2027-03")[0]).toMatchObject({ advice: 0, due: true, done: false });
		expect(fundLines(withFund([]), "2027-03")[0]).toMatchObject({ advice: 2_250_000, due: true, done: false });
	});
	it("grams given to a fund count toward its target", () => {
		const b = { ...withFund([], [{ fund: "pajak", date: "2026-11-01", amount: 0, grams: 1 }]), lots: [{ id: "g", date: "2026-11-01", grams: 1, cost: 1_500_000 }] };
		expect(fundLines(b, DEC)[0].advice).toBe(250_000);
	});
	it("a fund without a date advises its fixed amount", () => {
		const umroh: Fund = { id: "umroh", name: "Umroh", target: 0, monthly: 250_000, starting: 0 };
		expect(fundLines(withFund([], [], [umroh]), DEC)[0].advice).toBe(250_000);
	});
	it("gold bought with spending money leaves Uang Harian; from savings it does not", () => {
		const b = (account: string) => ({ ...withFund([spend(1_600_000, { kind: "transfer", account, toAccount: "emas" })], [], []), gold: ["emas"] });
		expect(money(b("daily"))).toBe(4_000_000 - 1_600_000);
		expect(money(b("tabungan"))).toBe(4_000_000);
	});
});

describe("Dana Tahunan detail", () => {
	const pajak: Fund = { id: "pajak", name: "Pajak", target: 2_400_000, due: "2027-11-25", starting: 0 };
	const kontrakan: Fund = { id: "k", name: "Kontrakan", target: 24_000_000, due: "2027-02-28", starting: 0 };
	const b = (allocations: Allocation[], entries: Entry[] = [], lots: GoldLot[] = []): Book => ({ ...book(entries), funds: [pajak, kontrakan], savings: ["tabungan"], allocations, lots });
	const paid = spend(2_400_000, { date: "2026-12-05", account: "tabungan", fund: "pajak" });
	// 7 g bought in August for 19.000.000, all given to Kontrakan
	const lots7: GoldLot[] = [{ id: "g", date: "2026-08-30", grams: 7, cost: 19_000_000 }];
	const gold7: Allocation = { fund: "k", date: "2026-08-30", amount: 0, grams: 7 };

	it("money that paid this month's bill gives no checkmark", () => {
		const l = fundLines(b([{ fund: "pajak", date: "2026-12-05", amount: 2_400_000 }], [paid]), DEC)[0];
		expect(l).toMatchObject({ allocated: 2_400_000, kept: 0, done: false, bill: 2_400_000, billDate: "2026-12-05" });
	});
	it("no advice, no checkmark", () => {
		const umroh: Fund = { id: "u", name: "Umroh", target: 0, starting: 0 };
		expect(fundLines({ ...b([]), funds: [umroh] }, DEC)[0].done).toBe(false);
	});
	it("plans the months until the bill: this month, then the rest evenly", () => {
		const book1 = b([gold7, { fund: "k", date: "2026-12-08", amount: 3_000_000 }], [], lots7);
		expect(fundPlan(book1, kontrakan, DEC)).toEqual([{ month: DEC, amount: 3_000_000 }, { month: JAN, amount: 2_000_000 }]);
		expect(fundPlan(book1, kontrakan, DEC, 4_000_000)[1].amount).toBe(1_000_000);
	});
	it("counts gold at today's sell-back price when known, so gold worth less than it cost still asks for money", () => {
		// 7 g × 2.000.000 = 14.000.000 worth, not 19.000.000 cost: with 3.000.000 this month, 24 − 3 − 14 = 7.000.000 still missing in Jan (at cost: 2.000.000)
		const book1 = { ...b([gold7, { fund: "k", date: "2026-12-08", amount: 3_000_000 }], [], lots7), goldPrice: 2_000_000 };
		expect(fundPlan(book1, kontrakan, DEC, 3_000_000)[1].amount).toBe(7_000_000);
		expect(fundCollected(book1, kontrakan)).toBe(17_000_000);
	});
	it("gold is one pool of grams: what no fund holds is free, and grams given back are free again", () => {
		const more: GoldLot[] = [...lots7, { id: "g2", date: "2026-10-01", grams: 0.5, cost: 1_000_000 }];
		const book1 = { ...b([gold7, { fund: "pajak", date: "2026-12-01", amount: 0, grams: 0.3 }, { fund: "k", date: "2026-12-02", amount: 0, grams: -2 }], [], more), goldPrice: 2_000_000 };
		expect(freeGrams(book1)).toBe(2.2);
		expect(fundGrams(book1, kontrakan)).toBe(5);
		expect(fundCollected(book1, pajak)).toBe(600_000);
		expect(fundHistory(book1, kontrakan)[0]).toMatchObject({ kind: "emas", amount: -4_000_000, note: "2 g" });
	});
	it("traces the fund month by month and lists its history newest first", () => {
		const book1 = b([{ fund: "pajak", date: "2026-12-05", amount: 2_400_000 }], [paid]);
		expect(fundTrend(book1, pajak, DEC)).toEqual([{ month: DEC, total: 0 }]);
		expect(fundHistory(book1, pajak).map((h) => h.kind)).toEqual(["tagihan", "alokasi"]);
	});
});

describe("assetTrend", () => {
	it("counts every account at month end and gold at cost", () => {
		const lots: GoldLot[] = [{ id: "g1", date: "2026-12-05", grams: 1, cost: 1_600_000 }];
		const es = [income(1_000_000, { account: "a" }), spend(1_600_000, { date: "2026-12-05", account: "a", kind: "transfer", toAccount: "emas" })];
		expect(assetTrend(es, [{ id: "a", starting: 2_000_000 }], lots, [DEC]).map((p) => p.total)).toEqual([3_000_000]);
	});
});
