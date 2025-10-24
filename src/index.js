import "dotenv/config";
import express from "express";
import {
  register,
  nobitexLatency,
  wallexLatency,
  requestsCounter,
  lastDiffGauge,
  arbitrageFoundByRoute,
  arbitrageLastFoundTs,
} from "./metrics.js";
import { fetchNobitexPrices } from "./exchanges/nobitex.js";
import { fetchWallexPrices } from "./exchanges/wallex.js";
import { notifyTelegram } from "./notifier.js";

const app = express();
const port = Number(process.env.PORT || 3000);
const pairs = (process.env.PAIRS || "BTCUSDT,ETHUSDT")
  .split(",")
  .map((s) => s.trim().toUpperCase())
  .filter(Boolean);
const interval = Number(process.env.POLL_INTERVAL_MS || 5000);
const thresholdPct = Number(process.env.ARB_THRESHOLD_PCT || 0.1);

const notifyWindowMs = Number(process.env.NOTIFY_WINDOW_MS || 60_000);
const lastNotified = new Map(); // key: `${pair}|${buyEx}|${sellEx}` -> ts

function timeIt(hist, fn) {
  const end = hist.startTimer();
  return Promise.resolve()
    .then(fn)
    .then((res) => {
      end();
      return { ok: true, res };
    })
    .catch((err) => {
      end();
      return { ok: false, err };
    });
}

async function poll() {
  try {
    const [nob, wal] = await Promise.all([
      timeIt(nobitexLatency, () => fetchNobitexPrices(pairs)),
      timeIt(wallexLatency, () => fetchWallexPrices(pairs)),
    ]);

    requestsCounter.labels("nobitex", nob.ok ? "success" : "error").inc();
    requestsCounter.labels("wallex", wal.ok ? "success" : "error").inc();

    const nobPrices = nob.ok ? nob.res : {};
    const walPrices = wal.ok ? wal.res : {};

    for (const pair of pairs) {
      const a = nobPrices[pair];
      const b = walPrices[pair];
      if (!a || !b) continue;

      const scenarios = [
        {
          pair,
          buyEx: "nobitex",
          buy: a.minSell,
          sellEx: "wallex",
          sell: b.maxBuy,
          aTs: a.lastUpdate ?? null,
          bTs: b.lastUpdate ?? null,
        },
        {
          pair,
          buyEx: "wallex",
          buy: b.minSell,
          sellEx: "nobitex",
          sell: a.maxBuy,
          aTs: a.lastUpdate ?? null,
          bTs: b.lastUpdate ?? null,
        },
      ].filter((sc) => Number.isFinite(sc.buy) && Number.isFinite(sc.sell));

      for (const sc of scenarios) {
        const diff = sc.sell - sc.buy;
        const diffPct = (diff / sc.buy) * 100;

        lastDiffGauge.labels(pair, sc.buyEx, sc.sellEx).set(diff);

        if (diffPct > thresholdPct) {
          const key = `${pair}|${sc.buyEx}|${sc.sellEx}`;
          const nowMs = Date.now();

          arbitrageFoundByRoute.labels(pair, sc.buyEx, sc.sellEx).inc();
          arbitrageLastFoundTs
            .labels(pair, sc.buyEx, sc.sellEx)
            .set(Math.floor(nowMs / 1000));

          const last = lastNotified.get(key) || 0;
          if (nowMs - last >= notifyWindowMs) {
            const nowIso = new Date(nowMs).toISOString();
            const msg =
              `<b>Arbitrage Found</b>\n` +
              `Pair: <code>${pair}</code>\n` +
              `Time: ${nowIso}\n` +
              `Buy @ ${sc.buyEx.toUpperCase()}: ${sc.buy}\n` +
              `Sell @ ${sc.sellEx.toUpperCase()}: ${sc.sell}\n` +
              `Diff: ${diff.toFixed(4)} (${diffPct.toFixed(3)}%)\n`;
            await notifyTelegram(msg);
            console.log(msg);
            lastNotified.set(key, nowMs);
          }
        }
      }
    }
  } catch (e) {
    console.error("poll error:", e?.message || e);
  }
}

app.get("/health", (_, res) => res.send("OK"));
app.get("/metrics", async (_, res) => {
  res.set("Content-Type", register.contentType);
  res.end(await register.metrics());
});

app.listen(port, () => {
  console.log(`Service running on :${port}, pairs=${pairs.join(",")}`);
  poll();
  setInterval(poll, interval);
});
