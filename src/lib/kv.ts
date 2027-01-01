import { createClient } from "@vercel/kv";
import type {
  DataSourceMode,
  LoansDBState,
  OverdraftLoan,
  StocksDBState,
  StockSnapshot,
} from "./types";
import { DEMO_STOCKS_DATA } from "./demo-data";

const DB_KEY = "financial_dashboard_stocks_v1";
const LOANS_DB_KEYS = [
  "financial_dashboard_loans_v1",
  "financial_dashboard_loans",
  "loans_v1",
  "loans",
];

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

const EMPTY_LOANS_STATE: LoansDBState = {
  vehicleLoans: [],
  overdraftLoans: [],
  creditCardLoans: [],
};

function normalizeLoansState(raw: unknown): LoansDBState {
  if (!raw || typeof raw !== "object") {
    return EMPTY_LOANS_STATE;
  }
  const obj = raw as Omit<Partial<LoansDBState>, "overdraftLoans"> & {
    overdraftLoans?: Array<Partial<OverdraftLoan> & { amount?: number }>;
  };

  const overdraftLoans: OverdraftLoan[] = (obj.overdraftLoans || []).map((od) => ({
    id: String(od.id ?? ""),
    name: String(od.name ?? "Overdraft"),
    overdraftLimit: Number(od.overdraftLimit ?? od.amount ?? 0) || 0,
    startDate: String(od.startDate ?? ""),
    drawdowns: Array.isArray(od.drawdowns) ? od.drawdowns : [],
    settlements: Array.isArray(od.settlements) ? od.settlements : [],
    interestAccruals: Array.isArray(od.interestAccruals)
      ? od.interestAccruals
      : [],
  }));

  return {
    vehicleLoans: Array.isArray(obj.vehicleLoans) ? obj.vehicleLoans : [],
    overdraftLoans,
    creditCardLoans: Array.isArray(obj.creditCardLoans)
      ? obj.creditCardLoans
      : [],
  };
}

/**
 * Strictly READ-ONLY loader for loans (vehicle loans & overdraft settlements)
 * from the shared Upstash Redis / Vercel KV store used by Vault (/loans).
 */
export async function getLoansDataReadOnly(): Promise<{
  data: LoansDBState;
  connected: boolean;
  fetchedAt: string;
}> {
  const url = process.env.KV_REST_API_URL;
  const token =
    process.env.KV_REST_API_READ_ONLY_TOKEN || process.env.KV_REST_API_TOKEN;
  const fetchedAt = new Date().toISOString();

  if (!url || !token) {
    return {
      data: EMPTY_LOANS_STATE,
      connected: false,
      fetchedAt,
    };
  }

  try {
    const client = createClient({ url, token });
    const keysToTry = process.env.KV_LOANS_KEY
      ? [process.env.KV_LOANS_KEY, ...LOANS_DB_KEYS]
      : LOANS_DB_KEYS;

    for (const key of keysToTry) {
      const raw = await client.get<unknown>(key);
      if (raw !== null && raw !== undefined) {
        return {
          data: normalizeLoansState(raw),
          connected: true,
          fetchedAt,
        };
      }
    }

    return {
      data: EMPTY_LOANS_STATE,
      connected: true,
      fetchedAt,
    };
  } catch (err) {
    console.error("Failed to read loans data from KV:", err);
    return {
      data: EMPTY_LOANS_STATE,
      connected: false,
      fetchedAt,
    };
  }
}
