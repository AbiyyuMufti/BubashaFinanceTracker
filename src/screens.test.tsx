import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import { useStore } from "./lib/store";
import Today from "./pages/Today";
import Plan from "./pages/Plan";
import History from "./pages/History";
import Balances from "./pages/Balances";
import Summary from "./pages/Summary";
import Settings from "./pages/Settings";
import PlanAhead from "./components/PlanAhead";
import EntryForm from "./components/EntryForm";
import FundDetail from "./pages/FundDetail";
import { AllocateSheet } from "./components/Allocate";

const noop = () => {};
function All() {
	const s = useStore();
	return (
		<>
			<Today s={s} open={noop} goTo={noop} />|PLAN|
			<Plan s={s} open={noop} openCategories={noop} />|HIST|
			<History s={s} open={noop} />|BAL|
			<Balances s={s} open={noop} />|SUM|
			<Summary s={s} open={noop} />
			<PlanAhead s={s} onClose={noop} />
			<Settings s={s} openCategories={noop} signOut={noop} />|ENTRY|
			<EntryForm s={s} start={s.draft()} onClose={noop} />|FUND|
			{s.funds[0] && <FundDetail s={s} fund={s.funds[0]} back={noop} />}
			{s.funds[0] && <AllocateSheet s={s} fund={s.funds[0]} suggested={0} onDone={noop} />}
		</>
	);
}
it("renders every screen", () => {
	const text = renderToString(<All />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
	expect(text).toContain("Selisih BSI Rp 50.000"); // the open gap shows on Hari Ini and Riwayat
	expect(text).toContain("Lebih 82.600"); // a past day over its limit
	expect(text).toContain("Simpan sebagai"); // Rencana belanja renders
	expect(text).toContain("Pilih kategori…"); // the category picker field
	expect(text).toContain("Emas 0,6 g"); // grams given to a fund, on its card and detail
});
