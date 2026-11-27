export type MonthlySheetFlow = {
  yearMonth: string; // "YYYY-MM"
  totalAdded: number; // BUY sum
  totalSold: number; // SELL sum
  netFlow: number; // totalAdded - totalSold
  buyCount: number;
  sellCount: number;
};

const DEFAULT_SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1ujd4XOQzxQoGMwe2cmpmd9EjzkJweIKTRELhY-zRQ44/gviz/tq?tqx=out:csv&sheet=Transactions";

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

/**
 * Parses the "Transactions" sheet CSV into monthly BUY/SELL capital flows.
 * Format rules:
 *  - Month headers appear in col[0] as "MM/YYYY" (e.g. "11/2026").
 *  - Individual transactions have amount in col[4].
 *  - col[5] === "BUY" marks a BUY; all other transaction rows are SELL.
 */
export function parseTransactionsCsv(
  csvText: string
): Record<string, MonthlySheetFlow> {
  const flows: Record<string, MonthlySheetFlow> = {};
  const lines = csvText.split(/\r?\n/);

  let currentYM: string | null = null;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const cols = parseCsvLine(rawLine);

    const col0 = cols[0] || "";
    const monthHeaderMatch = col0.match(/^(\d{2})\/(\d{4})$/);
    if (monthHeaderMatch) {
      const [, mm, yyyy] = monthHeaderMatch;
      currentYM = `${yyyy}-${mm}`;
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
    const rowYM = currentYM || (dateMatch ? `${dateMatch[3]}-${dateMatch[2]}` : null);
    if (!rowYM) continue;

    // Individual transaction amount lives in col[4] (qty in col[2], price in col[3])
    const qty = parseAmount(cols[2]);
    const amount = parseAmount(cols[4]);
    if (amount <= 0 || qty <= 0) continue;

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

    const isBuy = (cols[5] || "").trim().toUpperCase() === "BUY";
    if (isBuy) {
      flows[rowYM].totalAdded += amount;
      flows[rowYM].buyCount += 1;
    } else {
      flows[rowYM].totalSold += amount;
      flows[rowYM].sellCount += 1;
    }
    flows[rowYM].netFlow = flows[rowYM].totalAdded - flows[rowYM].totalSold;
  }

  return flows;
}

export async function getSheetTransactionsReadOnly(): Promise<{
  flows: Record<string, MonthlySheetFlow>;
  connected: boolean;
}> {
  const url = process.env.TRANSACTIONS_SHEET_CSV_URL || DEFAULT_SHEET_CSV_URL;

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      console.error(`Failed to fetch Transactions sheet: HTTP ${res.status}`);
      return { flows: {}, connected: false };
    }
    const text = await res.text();
    const flows = parseTransactionsCsv(text);
    return { flows, connected: Object.keys(flows).length > 0 };
  } catch (err) {
    console.error("Error fetching Google Sheets Transactions:", err);
    return { flows: {}, connected: false };
  }
}
