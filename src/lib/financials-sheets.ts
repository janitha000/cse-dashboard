export type FinancialMonthIncome = {
  yearMonth: string; // "YYYY-MM"
  fy: string; // e.g. "2026-27"
  label: string; // e.g. "Apr '26"
  // Passive / Investment income (LKR)
  lkrFd: number;
  usdFd: number;
  usdFdUsd: number;
  calUt: number;
  tBill: number;
  dividends: number;
  ndbWealth: number;
  stockMarket: number;
  savingPlanner: number;
  severanceOther: number;
  severanceOtherUsd: number;
  totalPassive: number; // excludes severance
  totalOtherAndPassive: number; // includes severance
  // Active Salary
  salaryJanithaUsd: number;
  salaryJanithaLkr: number;
  salaryVindyaUsd: number;
  salaryVindyaLkr: number;
  salaryTotalUsd: number;
  salaryTotalLkr: number;
};

export type FinancialMonthCapital = {
  yearMonth: string; // "YYYY-MM"
  fy: string;
  label: string;
  ndbTotal: number;
  ndbSavings: number;
  ndbLkrFd: number;
  ndbUsdFd: number;
  hasNdbBreakdown: boolean;
  commercial: number;
  calUt: number;
  treasuryBills: number;
  stockMarket: number;
  ndbWealth: number;
  totalNetWorth: number;
};

export type ParsedFinancialsData = {
  incomeMonths: FinancialMonthIncome[];
  capitalMonths: FinancialMonthCapital[];
  fys: string[];
  connected: boolean;
  fetchedAt: string;
};

const DEFAULT_FINANCIALS_SHEET_ID = "1T2Cwx0tYyslTo7JA70TfP0tIzaILzlyUDCg1ZZvhaAs";

export const FINANCIALS_SHEET_VIEW_URL = `https://docs.google.com/spreadsheets/d/${DEFAULT_FINANCIALS_SHEET_ID}/edit?usp=sharing`;

type SheetTabDef = {
  fy: string; // "2023-24"
  name: string; // "23/24"
  gid: string;
};

const FALLBACK_TABS: SheetTabDef[] = [
  { fy: "2023/2024", name: "23/24", gid: "0" },
  { fy: "2024/2025", name: "24/25", gid: "791495995" },
  { fy: "2025/2026", name: "25/26", gid: "1782790329" },
  { fy: "2026/2027", name: "26/27", gid: "651608329" },
];

const FY_MONTH_OFFSETS: Array<{ mm: string; nextYear: boolean; short: string }> = [
  { mm: "04", nextYear: false, short: "Apr" },
  { mm: "05", nextYear: false, short: "May" },
  { mm: "06", nextYear: false, short: "Jun" },
  { mm: "07", nextYear: false, short: "Jul" },
  { mm: "08", nextYear: false, short: "Aug" },
  { mm: "09", nextYear: false, short: "Sep" },
  { mm: "10", nextYear: false, short: "Oct" },
  { mm: "11", nextYear: false, short: "Nov" },
  { mm: "12", nextYear: false, short: "Dec" },
  { mm: "01", nextYear: true, short: "Jan" },
  { mm: "02", nextYear: true, short: "Feb" },
  { mm: "03", nextYear: true, short: "Mar" },
];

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

function parseNum(raw: string | undefined): number {
  if (!raw) return 0;
  const cleaned = raw.replace(/,/g, "").replace(/Rs\.?/i, "").trim();
  if (!cleaned) return 0;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : 0;
}

function extract12Months(cols: string[]): number[] {
  const arr: number[] = [];
  for (let i = 1; i <= 12; i++) {
    arr.push(parseNum(cols[i]));
  }
  return arr;
}

function sum12(arr: number[]): number {
  return arr.reduce((s, v) => s + v, 0);
}

function fyTabNameToFY(name: string): string | null {
  const m = name.replace(/\\\//g, "/").trim().match(/^(\d{2})\/(\d{2})$/);
  if (!m) return null;
  return `20${m[1]}/20${m[2]}`;
}

function buildMonthSlots(fy: string): Array<{ yearMonth: string; label: string }> {
  const startYear = Number(fy.slice(0, 4));
  return FY_MONTH_OFFSETS.map((m) => {
    const y = m.nextYear ? startYear + 1 : startYear;
    return {
      yearMonth: `${y}-${m.mm}`,
      label: `${m.short} '${String(y).slice(2)}`,
    };
  });
}

function findImpliedRate(cols: string[], monthlyUsdSum: number): number {
  // Look in summary columns (13..16) for an annual LKR total that is ~200x..450x the USD sum
  if (monthlyUsdSum <= 0) return 300;
  for (let i = 13; i < cols.length; i++) {
    const val = parseNum(cols[i]);
    if (val > 0) {
      const ratio = val / monthlyUsdSum;
      if (ratio >= 200 && ratio <= 450) {
        return ratio;
      }
    }
  }
  return 300;
}

/**
 * Parses a single Financial Year tab CSV (23/24, 24/25, 25/26, 26/27, ...).
 * Ignores unlabeled WHT/gross sub-rows under FDs, ignores Redemptions, and ignores Tax sections.
 */
export function parseFinancialsTabCsv(
  csvText: string,
  fy: string
): {
  incomeMonths: FinancialMonthIncome[];
  capitalMonths: FinancialMonthCapital[];
} {
  const rows = csvText
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0)
    .map(parseCsvLine);

  const slots = buildMonthSlots(fy);

  const lkrFd = new Array(12).fill(0);
  const usdFdUsd = new Array(12).fill(0);
  const usdFdLkr = new Array(12).fill(0);
  const calUt = new Array(12).fill(0);
  const tBill = new Array(12).fill(0);
  const dividends = new Array(12).fill(0);
  const ndbWealth = new Array(12).fill(0);
  const stockMarketInc = new Array(12).fill(0);
  const savingPlanner = new Array(12).fill(0);
  const severanceUsd = new Array(12).fill(0);
  const severanceLkr = new Array(12).fill(0);

  const salJanUsd = new Array(12).fill(0);
  const salJanLkr = new Array(12).fill(0);
  const salVinUsd = new Array(12).fill(0);
  const salVinLkr = new Array(12).fill(0);

  // Capital / Net Worth arrays
  const capNdb = new Array(12).fill(0);
  const capNdbSavings = new Array(12).fill(0);
  const capNdbLkrFd = new Array(12).fill(0);
  const capNdbUsdFd = new Array(12).fill(0);
  const capCommercial = new Array(12).fill(0);
  const capCalUt = new Array(12).fill(0);
  const capTBill = new Array(12).fill(0);
  const capStocks = new Array(12).fill(0);
  const capNdbWealth = new Array(12).fill(0);
  const capTotal = new Array(12).fill(0);

  type Section =
    | "start"
    | "fd"
    | "usd_fd"
    | "other_income"
    | "post_income_gap"
    | "salary"
    | "capital";

  let section: Section = "start";
  let hasMonthlyTotalFdRow = false;

  // Pre-scan to see if this tab has the modern "Monthly Total FD" row (25/26+)
  for (const cols of rows) {
    if ((cols[0] || "").trim().toLowerCase() === "monthly total fd") {
      hasMonthlyTotalFdRow = true;
      break;
    }
  }

  for (let r = 0; r < rows.length; r++) {
    const cols = rows[r];
    const label = (cols[0] || "").trim();
    const lower = label.toLowerCase();
    const vals = extract12Months(cols);

    // Stop once we hit summary / tax / scratchpad blocks below Capital
    if (
      lower === "total incomes" ||
      lower === "foreign tax" ||
      lower === "tax calculations" ||
      lower === "average monthly income" ||
      lower === "total fd income" ||
      lower === "tax"
    ) {
      break;
    }

    // Section transitions (never override once inside the Capital / Net Worth block)
    if (section !== "capital") {
      if (lower === "fd") {
        section = "fd";
        continue;
      }

      if (lower === "usd fd" || lower === "fd usd") {
        // In 24/25, "FD USD" row itself holds the monthly USD values + annual LKR
        if (sum12(vals) > 0) {
          const rate = findImpliedRate(cols, sum12(vals));
          for (let i = 0; i < 12; i++) {
            usdFdUsd[i] += vals[i];
            usdFdLkr[i] += Math.round(vals[i] * rate);
          }
          section = "other_income";
        } else {
          section = "usd_fd";
        }
        continue;
      }

      if (lower === "monthly total fd") {
        for (let i = 0; i < 12; i++) {
          lkrFd[i] = vals[i];
        }
        section = "other_income";
        continue;
      }

      if (lower === "monthly total usd fd") {
        for (let i = 0; i < 12; i++) {
          usdFdUsd[i] = vals[i];
        }
        // Next row is the LKR-converted USD FD interest
        if (r + 1 < rows.length && !(rows[r + 1][0] || "").trim()) {
          const nextVals = extract12Months(rows[r + 1]);
          for (let i = 0; i < 12; i++) {
            usdFdLkr[i] = nextVals[i];
          }
          r++;
        }
        section = "other_income";
        continue;
      }

      if (lower === "total other income") {
        continue;
      }

      if (lower === "total monthly income" || lower === "monthly income") {
        section = "post_income_gap";
        continue;
      }

      if (lower === "salary") {
        section = "salary";
        continue;
      }

      if (lower === "total capital" || lower === "total wealth") {
        section = "capital";
        continue;
      }
    }

    // Inline Salary rows in 23/24 and 24/25 (appear without a "Salary" header)
    if (lower.startsWith("salary") && lower.includes("janitha")) {
      const rate = findImpliedRate(cols, sum12(vals));
      for (let i = 0; i < 12; i++) {
        salJanUsd[i] = vals[i];
        salJanLkr[i] = Math.round(vals[i] * rate);
      }
      continue;
    }
    if (lower.startsWith("salary") && lower.includes("vindya")) {
      const rate = findImpliedRate(cols, sum12(vals));
      for (let i = 0; i < 12; i++) {
        salVinUsd[i] = vals[i];
        salVinLkr[i] = Math.round(vals[i] * rate);
      }
      continue;
    }

    // Section-specific row parsing
    if (section === "fd") {
      // In 25/26+, we use the exact "Monthly Total FD" row; in 23/24 & 24/25,
      // sum ONLY labeled FD / Money Market rows (skips unlabeled WHT and Gross rows!)
      if (!hasMonthlyTotalFdRow && label) {
        if (/^\d{8,}$/.test(label) || lower.includes("money market")) {
          for (let i = 0; i < 12; i++) {
            lkrFd[i] += vals[i];
          }
        }
      }
      continue;
    }

    if (section === "usd_fd") {
      // In 23/24, there's an unlabeled row under "FD USD" with USD in cols 1..12 and LKR in col 15
      if (!label && sum12(vals) > 0) {
        const rate = findImpliedRate(cols, sum12(vals));
        for (let i = 0; i < 12; i++) {
          usdFdUsd[i] += vals[i];
          usdFdLkr[i] += Math.round(vals[i] * rate);
        }
      }
      continue;
    }

    if (section === "other_income" || section === "post_income_gap") {
      // Check for severance / one-off other income rows (unlabeled pair in gap OR explicitly labeled)
      const isExplicitOther =
        lower.includes("severance") ||
        lower.includes("severence") ||
        lower === "bonus" ||
        lower === "other income";

      if (section === "post_income_gap" || isExplicitOther) {
        if ((!label || isExplicitOther) && sum12(vals) > 0) {
          // Check if the next row is unlabeled with LKR values (USD row + LKR row pair)
          const nextRow = r + 1 < rows.length ? rows[r + 1] : null;
          const nextLabel = nextRow ? (nextRow[0] || "").trim() : "x";
          const nextVals = nextRow ? extract12Months(nextRow) : [];
          if (nextRow && !nextLabel && sum12(nextVals) > sum12(vals) * 50) {
            for (let i = 0; i < 12; i++) {
              severanceUsd[i] += vals[i];
              severanceLkr[i] += nextVals[i];
            }
            r++;
          } else if (sum12(vals) >= 10_000 || isExplicitOther) {
            for (let i = 0; i < 12; i++) {
              severanceLkr[i] += vals[i];
            }
          }
        }
        continue;
      }

      if (!label) continue;
      if (lower === "redemptions" || lower === "cal") continue;

      if (
        lower.includes("equity fund") ||
        lower.includes("income opportunity fund") ||
        lower.includes("high yield fund") ||
        lower.includes("income fund") ||
        lower.includes("investment grade fund")
      ) {
        for (let i = 0; i < 12; i++) calUt[i] += vals[i];
      } else if (lower.startsWith("tbill")) {
        for (let i = 0; i < 12; i++) tBill[i] += vals[i];
      } else if (lower.startsWith("dividend") || lower.startsWith("divident")) {
        for (let i = 0; i < 12; i++) dividends[i] += vals[i];
      } else if (lower.includes("ndb") && lower.includes("fund")) {
        for (let i = 0; i < 12; i++) ndbWealth[i] += vals[i];
      } else if (lower === "stock market") {
        for (let i = 0; i < 12; i++) stockMarketInc[i] += vals[i];
      } else if (lower.includes("saving planner")) {
        for (let i = 0; i < 12; i++) savingPlanner[i] += vals[i];
      }
      continue;
    }

    if (section === "salary") {
      if (lower === "janitha") {
        for (let i = 0; i < 12; i++) salJanUsd[i] = vals[i];
        if (r + 1 < rows.length && !(rows[r + 1][0] || "").trim()) {
          const nextVals = extract12Months(rows[r + 1]);
          for (let i = 0; i < 12; i++) salJanLkr[i] = nextVals[i];
          r++;
        }
      } else if (lower === "vindya") {
        for (let i = 0; i < 12; i++) salVinUsd[i] = vals[i];
        if (r + 1 < rows.length && !(rows[r + 1][0] || "").trim()) {
          const nextVals = extract12Months(rows[r + 1]);
          for (let i = 0; i < 12; i++) salVinLkr[i] = nextVals[i];
          r++;
        }
      }
      continue;
    }

    if (section === "capital") {
      if (lower === "ndb") {
        for (let i = 0; i < 12; i++) capNdb[i] = vals[i];
      } else if (lower === "savings") {
        for (let i = 0; i < 12; i++) capNdbSavings[i] = vals[i];
      } else if (lower === "lkr fd") {
        for (let i = 0; i < 12; i++) capNdbLkrFd[i] = vals[i];
      } else if (lower === "usd fd") {
        for (let i = 0; i < 12; i++) capNdbUsdFd[i] = vals[i];
      } else if (lower === "commercial") {
        for (let i = 0; i < 12; i++) capCommercial[i] = vals[i];
      } else if (lower === "cal ut") {
        for (let i = 0; i < 12; i++) capCalUt[i] = vals[i];
      } else if (lower === "treasury bills" || lower === "cal tb") {
        for (let i = 0; i < 12; i++) capTBill[i] = vals[i];
      } else if (lower === "stock market") {
        for (let i = 0; i < 12; i++) capStocks[i] = vals[i];
      } else if (lower === "ndb wealth") {
        for (let i = 0; i < 12; i++) capNdbWealth[i] = vals[i];
      } else if (lower === "total" || lower === "net worth") {
        for (let i = 0; i < 12; i++) capTotal[i] = vals[i];
      }
      continue;
    }
  }

  const incomeMonths: FinancialMonthIncome[] = [];
  const capitalMonths: FinancialMonthCapital[] = [];

  for (let i = 0; i < 12; i++) {
    const totalPassive =
      lkrFd[i] +
      usdFdLkr[i] +
      calUt[i] +
      tBill[i] +
      dividends[i] +
      ndbWealth[i] +
      stockMarketInc[i] +
      savingPlanner[i];

    const totalOtherAndPassive = totalPassive + severanceLkr[i];
    const salaryTotalUsd = salJanUsd[i] + salVinUsd[i];
    const salaryTotalLkr = salJanLkr[i] + salVinLkr[i];

    if (totalOtherAndPassive > 0 || salaryTotalLkr > 0 || salaryTotalUsd > 0) {
      incomeMonths.push({
        yearMonth: slots[i].yearMonth,
        fy,
        label: slots[i].label,
        lkrFd: lkrFd[i],
        usdFd: usdFdLkr[i],
        usdFdUsd: usdFdUsd[i],
        calUt: calUt[i],
        tBill: tBill[i],
        dividends: dividends[i],
        ndbWealth: ndbWealth[i],
        stockMarket: stockMarketInc[i],
        savingPlanner: savingPlanner[i],
        severanceOther: severanceLkr[i],
        severanceOtherUsd: severanceUsd[i],
        totalPassive,
        totalOtherAndPassive,
        salaryJanithaUsd: salJanUsd[i],
        salaryJanithaLkr: salJanLkr[i],
        salaryVindyaUsd: salVinUsd[i],
        salaryVindyaLkr: salVinLkr[i],
        salaryTotalUsd,
        salaryTotalLkr,
      });
    }

    const computedCapSum =
      capNdb[i] +
      capCommercial[i] +
      capCalUt[i] +
      capTBill[i] +
      capStocks[i] +
      capNdbWealth[i];
    const totalNetWorth = capTotal[i] > 0 ? capTotal[i] : computedCapSum;

    if (totalNetWorth > 0) {
      const hasNdbBreakdown =
        capNdbSavings[i] > 0 || capNdbLkrFd[i] > 0 || capNdbUsdFd[i] > 0;
      capitalMonths.push({
        yearMonth: slots[i].yearMonth,
        fy,
        label: slots[i].label,
        ndbTotal: capNdb[i],
        ndbSavings: capNdbSavings[i],
        ndbLkrFd: capNdbLkrFd[i],
        ndbUsdFd: capNdbUsdFd[i],
        hasNdbBreakdown,
        commercial: capCommercial[i],
        calUt: capCalUt[i],
        treasuryBills: capTBill[i],
        stockMarket: capStocks[i],
        ndbWealth: capNdbWealth[i],
        totalNetWorth,
      });
    }
  }

  return { incomeMonths, capitalMonths };
}

async function discoverFyTabs(sheetId: string): Promise<SheetTabDef[]> {
  try {
    const res = await fetch(
      `https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`,
      { cache: "no-store" }
    );
    if (!res.ok) return FALLBACK_TABS;
    const html = await res.text();
    const regex =
      /items\.push\(\{name:\s*"([^"]+)",\s*pageUrl:\s*"[^"]*",\s*gid:\s*"([^"]+)"/g;
    const discovered: SheetTabDef[] = [];
    let match: RegExpExecArray | null;
    while ((match = regex.exec(html)) !== null) {
      const rawName = match[1].replace(/\\\//g, "/");
      const fy = fyTabNameToFY(rawName);
      if (fy) {
        discovered.push({ fy, name: rawName, gid: match[2] });
      }
    }
    return discovered.length > 0 ? discovered : FALLBACK_TABS;
  } catch {
    return FALLBACK_TABS;
  }
}

export async function getFinancialsDataReadOnly(): Promise<ParsedFinancialsData> {
  const sheetId = process.env.FINANCIALS_SHEET_ID || DEFAULT_FINANCIALS_SHEET_ID;
  const fetchedAt = new Date().toISOString();

  try {
    const tabs = await discoverFyTabs(sheetId);
    const results = await Promise.all(
      tabs.map(async (tab) => {
        const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${tab.gid}`;
        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          console.error(
            `Failed to fetch Financials tab ${tab.name} (gid=${tab.gid}): HTTP ${res.status}`
          );
          return null;
        }
        const csv = await res.text();
        return { fy: tab.fy, ...parseFinancialsTabCsv(csv, tab.fy) };
      })
    );

    const incomeMonths: FinancialMonthIncome[] = [];
    const capitalMonths: FinancialMonthCapital[] = [];
    const fySet = new Set<string>();

    for (const r of results) {
      if (!r) continue;
      if (r.incomeMonths.length > 0 || r.capitalMonths.length > 0) {
        fySet.add(r.fy);
      }
      incomeMonths.push(...r.incomeMonths);
      capitalMonths.push(...r.capitalMonths);
    }

    incomeMonths.sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));
    capitalMonths.sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

    return {
      incomeMonths,
      capitalMonths,
      fys: Array.from(fySet).sort((a, b) => b.localeCompare(a)),
      connected: incomeMonths.length > 0 || capitalMonths.length > 0,
      fetchedAt,
    };
  } catch (err) {
    console.error("Error fetching Financials Google Sheet:", err);
    return {
      incomeMonths: [],
      capitalMonths: [],
      fys: [],
      connected: false,
      fetchedAt,
    };
  }
}
