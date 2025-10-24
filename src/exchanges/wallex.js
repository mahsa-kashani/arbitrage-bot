// exchanges/wallex.js
import axios from "axios";

export async function fetchWallexPrices(pairs = []) {
  const results = {};

  for (const pair of pairs) {
    const url = `https://api.wallex.ir/v1/depth?symbol=${pair}`;
    try {
      const { data } = await axios.get(url);

      const depth = data?.result;
      const bids = depth?.bid ?? [];
      const asks = depth?.ask ?? [];

      const maxBuy = Number(bids?.[0]?.price);
      const minSell = Number(asks?.[0]?.price);

      if (Number.isFinite(maxBuy) && Number.isFinite(minSell)) {
        results[pair] = { maxBuy, minSell };
      }
    } catch (e) {
      console.warn("Wallex fetch failed for", pair, e?.message);
    }
  }
  // console.log("wallex", results);
  return results;
}
