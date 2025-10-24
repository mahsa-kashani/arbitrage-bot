import client from "prom-client";

const Registry = client.Registry;
export const register = new Registry();

client.collectDefaultMetrics({ register });

export const nobitexLatency = new client.Histogram({
  name: "exchange_nobitex_response_seconds",
  help: "Nobitex response time in seconds",
  buckets: [0.05, 0.1, 0.2, 0.4, 0.8, 1.5, 3],
});

export const wallexLatency = new client.Histogram({
  name: "exchange_wallex_response_seconds",
  help: "Wallex response time in seconds",
  buckets: [0.05, 0.1, 0.2, 0.4, 0.8, 1.5, 3],
});

export const requestsCounter = new client.Counter({
  name: "exchange_requests_total",
  help: "Total requests by exchange and status",
  labelNames: ["exchange", "status"],
});

export const arbitrageFoundByRoute = new client.Counter({
  name: "arbitrage_found_by_route_total",
  help: "Arbitrage opportunities found by pair and route",
  labelNames: ["pair", "buy_exchange", "sell_exchange"],
});

export const arbitrageLastFoundTs = new client.Gauge({
  name: "arbitrage_last_found_timestamp_seconds",
  help: "Unix time of last arbitrage detection",
  labelNames: ["pair", "buy_exchange", "sell_exchange"],
});
export const lastDiffGauge = new client.Gauge({
  name: "pair_last_diff",
  help: "Last observed price diff (sellB - buyA) for a pair",
  labelNames: ["pair", "buy_exchange", "sell_exchange"],
});

[
  nobitexLatency,
  wallexLatency,
  requestsCounter,
  lastDiffGauge,
  arbitrageFoundByRoute,
  arbitrageLastFoundTs,
].forEach((m) => register.registerMetric(m));
