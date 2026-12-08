// Today's BSI gold price per gram, from a free community service (the same one the old spreadsheet used).
// shortcut: unofficial source with no guarantee; if it stops, the last price seen stays with its date. Upgrade: a price typed by hand.
const URL = "https://logam-mulia-api.iamutaki.workers.dev/api/prices/bankbsi";
const KEY = "bubasha-gold";
const FRESH = 2 * 3600e3; // the source itself refreshes a few times a day

export type GoldPrice = { buy: number; sell: number; date: string }; // buy = what BSI asks, sell = what BSI pays back

function saved(): (GoldPrice & { at: number }) | null {
	try {
		return JSON.parse(localStorage.getItem(KEY) ?? "null");
	} catch {
		return null;
	}
}

export async function goldPrice(): Promise<GoldPrice | null> {
	const last = saved();
	if (last && Date.now() - last.at < FRESH) return last;
	try {
		const r = await fetch(URL);
		const row = (await r.json()).data.at(-1);
		const price = { buy: Math.round(row.sellPrice), sell: Math.round(row.buybackPrice), date: String(row.recordedDate) };
		if (!(price.buy > 0 && price.sell > 0)) throw new Error("bad price");
		try {
			localStorage.setItem(KEY, JSON.stringify({ ...price, at: Date.now() }));
		} catch {
			// storage blocked: fetch again next time
		}
		return price;
	} catch {
		return last; // offline or the source changed: the last price seen, or nothing
	}
}
