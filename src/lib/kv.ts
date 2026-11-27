import { createClient } from "@vercel/kv";
import type { DataSourceMode, StocksDBState, StockSnapshot } from "./types";
import { DEMO_STOCKS_DATA } from "./demo-data";

const DB_KEY = "financial_dashboard_stocks_v1";

function normalizeState(raw: StocksDBState | StockSnapshot[] | null): StocksDBState {
  if (!raw) {
    return {
      snapshots: [],
      dividends: [],
      transactions: [],
      realizedGains: [],
      dividendGains: [],
      dailyPoints: [],
      capitalTransactions: [],
      monthlyMetrics: [],
    };
  }
  if (Array.isArray(raw)) {
    return {
      snapshots: raw,
      dividends: [],
      transactions: [],
      realizedGains: [],
      dividendGains: [],
      dailyPoints: [],
      capitalTransactions: [],
      monthlyMetrics: [],
    };
  }
  return {
    snapshots: raw.snapshots || [],
    dividends: raw.dividends || [],
    transactions: raw.transactions || [],
    realizedGains: raw.realizedGains || [],
    dividendGains: raw.dividendGains || [],
    dailyPoints: raw.dailyPoints || [],
    monthlyDailyInputs: raw.monthlyDailyInputs || {},
    capitalTransactions: raw.capitalTransactions || [],
    monthlyBaseCosts: raw.monthlyBaseCosts || {},
    monthlyMetrics: raw.monthlyMetrics || [],
  };
}

/**
 * Strictly READ-ONLY loader from the shared Upstash Redis / Vercel KV store.
 * Prefers KV_REST_API_READ_ONLY_TOKEN to enforce read-only access at the DB level.
 */
export async function getStocksDataReadOnly(): Promise<{
  data: StocksDBState;
  source: DataSourceMode;
  fetchedAt: string;
  warning?: string;
}> {
  const url = process.env.KV_REST_API_URL;
  const token =
    process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN;

  if (!url || !token) {
    return {
      data: DEMO_STOCKS_DATA,
      source: "demo",
      fetchedAt: new Date().toISOString(),
      warning:
        "Upstash Redis env vars not set in .env.local — showing realistic CSE preview data.",
    };
  }

  try {
    const client = createClient({ url, token });
    const raw = await client.get<StocksDBState | StockSnapshot[]>(DB_KEY);
    return {
      data: normalizeState(raw),
      source: "live",
      fetchedAt: new Date().toISOString(),
    };
  } catch (err) {
    console.error("Failed to read financial_dashboard_stocks_v1 from KV:", err);
    return {
      data: DEMO_STOCKS_DATA,
      source: "demo",
      fetchedAt: new Date().toISOString(),
      warning: `Could not reach Upstash Redis (${err instanceof Error ? err.message : "unknown error"}) — showing preview data.`,
    };
  }
}
