import axios from "axios";

export async function fetchNobitexPrices(pairs = []) {
  const results = {};
  for (const pair of pairs) {
    const url = `https://apiv2.nobitex.ir/v3/orderbook/${pair}`;
    try {
      const { data } = await axios.get(url);
      const bids = data?.bids || [];
      const asks = data?.asks || [];
      const maxBuy = Number(bids?.[0]?.[0]);
      const minSell = Number(asks?.[0]?.[0]);
      const lastUpdate = data?.lastUpdate || null;

      if (Number.isFinite(maxBuy) && Number.isFinite(minSell)) {
        results[pair] = { maxBuy, minSell, lastUpdate };
      }
    } catch (e) {
      console.warn("Nobitex fetch failed for", pair, e?.message);
    }
  }
  // console.log("nobitex", results);
  return results;
}
