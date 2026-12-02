export type MonthlySheetFlow = {
  yearMonth: string; // "YYYY-MM"
  totalAdded: number; // BUY sum
  totalSold: number; // SELL sum
  netFlow: number; // totalAdded - totalSold
  buyCount: number;
  sellCount: number;
};

export type SheetTransaction = {
  id: string;
  yearMonth: string; // "YYYY-MM"
  date: string; // raw date string if provided, else ""
  ticker: string; // normalized ticker, e.g. "SAMP", "HNB.X"
  rawTicker: string;
  type: "BUY" | "SELL";
  quantity: number;
  price: number;
  amount: number;
  realizedPnl?: number;
  realizedPnlPct?: number;
};

const DEFAULT_SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1ujd4XOQzxQoGMwe2cmpmd9EjzkJweIKTRELhY-zRQ44/gviz/tq?tqx=out:csv&sheet=Transactions";

/**
 * Normalizes CSE tickers so "SAMP.N000" and "SAMP.N0000" merge into "SAMP",
 * while keeping non-voting share classes like "HNB.X0000" / "SEMB.X000" as "HNB.X" / "SEMB.X".
 */
export function normalizeSheetTicker(raw: string): string {
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return "";
  if (/\.X\d+$/i.test(cleaned)) {
    return cleaned.replace(/\.X\d+$/i, ".X");
  }
  return cleaned.replace(/\.N\d+$/i, "");
}

/** Minimal RFC-4180 CSV line parser that handles quoted commas like "414,109". */
function parseCsvLine(line: string): string[] {
  const cols: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cols.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cols.push(current.trim());
  return cols;
}

function parseAmount(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, "").replace(/Rs\.?/i, "").trim();
  if (!cleaned) return 0;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

function parsePercent(raw: string | undefined): number | undefined {
  if (!raw) return undefined;
  const cleaned = raw.replace(/%/g, "").replace(/,/g, "").trim();
  if (!cleaned) return undefined;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : undefined;
}

export type ParsedTransactionsSheet = {
  flows: Record<string, MonthlySheetFlow>;
  transactions: SheetTransaction[];
  months: string[];
};

/**
 * Parses the "Transactions" sheet CSV into both monthly BUY/SELL capital flows
 * and individual normalized transaction records.
 * Format rules:
 *  - Month headers appear in col[0] as "MM/YYYY" (e.g. "11/2026").
 *  - Ticker is in col[1] (blank continuation rows inherit the previous ticker in the same month).
 *  - Qty in col[2], price in col[3], total amount in col[4].
 *  - col[5] === "BUY" marks a BUY; all other transaction rows are SELL.
 *  - Optional SELL PnL amount in col[6] and signed PnL % in col[7].
 */
export function parseTransactionsSheetCsv(
  csvText: string
): ParsedTransactionsSheet {
  const flows: Record<string, MonthlySheetFlow> = {};
  const transactions: SheetTransaction[] = [];
  const monthSet = new Set<string>();
  const lines = csvText.split(/\r?\n/);

  let currentYM: string | null = null;
  let lastTickerInMonth = "";
  let rowIndex = 0;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const cols = parseCsvLine(rawLine);

    const col0 = cols[0] || "";
    const monthHeaderMatch = col0.match(/^(\d{2})\/(\d{4})$/);
    if (monthHeaderMatch) {
      const [, mm, yyyy] = monthHeaderMatch;
      currentYM = `${yyyy}-${mm}`;
      lastTickerInMonth = "";
      monthSet.add(currentYM);
      if (!flows[currentYM]) {
        flows[currentYM] = {
          yearMonth: currentYM,
          totalAdded: 0,
          totalSold: 0,
          netFlow: 0,
          buyCount: 0,
          sellCount: 0,
        };
      }
      continue;
    }

    // Always trust the active MM/YYYY section header first so mixed DD/MM vs MM/DD
    // trade dates (e.g. "05/11/2026" inside the "05/2026" section) never leak into another month.
    const dateMatch = col0.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const rowYM =
      currentYM || (dateMatch ? `${dateMatch[3]}-${dateMatch[2]}` : null);
    if (!rowYM) continue;

    // Individual transaction amount lives in col[4] (qty in col[2], price in col[3])
    const qty = parseAmount(cols[2]);
    const price = parseAmount(cols[3]);
    const amount = parseAmount(cols[4]);
    if (amount <= 0 || qty <= 0) continue;

    monthSet.add(rowYM);
    if (!flows[rowYM]) {
      flows[rowYM] = {
        yearMonth: rowYM,
        totalAdded: 0,
        totalSold: 0,
        netFlow: 0,
        buyCount: 0,
        sellCount: 0,
      };
    }

    const rawTicker = (cols[1] || "").trim();
    const normalizedTicker = normalizeSheetTicker(rawTicker) || lastTickerInMonth || "UNKNOWN";
    if (rawTicker) {
      lastTickerInMonth = normalizedTicker;
    }

    const isBuy = (cols[5] || "").trim().toUpperCase() === "BUY";
    if (isBuy) {
      flows[rowYM].totalAdded += amount;
      flows[rowYM].buyCount += 1;
    } else {
      flows[rowYM].totalSold += amount;
      flows[rowYM].sellCount += 1;
    }
    flows[rowYM].netFlow = flows[rowYM].totalAdded - flows[rowYM].totalSold;

    let realizedPnl: number | undefined;
    let realizedPnlPct: number | undefined;
    if (!isBuy) {
      const pct = parsePercent(cols[7]);
      const rawPnl = parseAmount(cols[6]);
      if (pct !== undefined) {
        realizedPnlPct = pct;
      }
      if (cols[6] && rawPnl !== 0) {
        realizedPnl =
          pct !== undefined && pct < 0 && rawPnl > 0 ? -rawPnl : rawPnl;
      }
    }

    transactions.push({
      id: `stx-${rowYM}-${rowIndex++}`,
      yearMonth: rowYM,
      date: dateMatch ? col0 : "",
      ticker: normalizedTicker,
      rawTicker: rawTicker || normalizedTicker,
      type: isBuy ? "BUY" : "SELL",
      quantity: qty,
      price,
      amount,
      realizedPnl,
      realizedPnlPct,
    });
  }

  return {
    flows,
    transactions,
    months: Array.from(monthSet).sort(),
  };
}

export function parseTransactionsCsv(
  csvText: string
): Record<string, MonthlySheetFlow> {
  return parseTransactionsSheetCsv(csvText).flows;
}

export async function getSheetTransactionsReadOnly(): Promise<{
  flows: Record<string, MonthlySheetFlow>;
  transactions: SheetTransaction[];
  months: string[];
  connected: boolean;
}> {
  const url = process.env.TRANSACTIONS_SHEET_CSV_URL || DEFAULT_SHEET_CSV_URL;

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      console.error(`Failed to fetch Transactions sheet: HTTP ${res.status}`);
      return { flows: {}, transactions: [], months: [], connected: false };
    }
    const text = await res.text();
    const parsed = parseTransactionsSheetCsv(text);
    return {
      flows: parsed.flows,
      transactions: parsed.transactions,
      months: parsed.months,
      connected: Object.keys(parsed.flows).length > 0,
    };
  } catch (err) {
    console.error("Error fetching Google Sheets Transactions:", err);
    return { flows: {}, transactions: [], months: [], connected: false };
  }
}
