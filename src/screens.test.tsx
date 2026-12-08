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
			<Settings s={s} openCategories={noop} signOut={noop} />
		</>
	);
}
it("renders every screen", () => {
	const text = renderToString(<All />).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
	expect(text).toContain("Selisih BSI Rp 50.000"); // the open gap shows on Hari Ini and Riwayat
	expect(text).toContain("Lebih 112.600"); // a past day over its limit (after the sample funds set money aside)
	expect(text).toContain("Simpan sebagai"); // Rencana belanja renders
});
