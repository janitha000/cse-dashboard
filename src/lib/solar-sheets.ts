export type SolarMonthEntry = {
  monthLabel: string; // e.g. "Sep 2025"
  yearMonth: string; // "YYYY-MM"
  solarKwh: number;
};

export type SolarBillingCycle = {
  id: string;
  label: string; // e.g. "Sep–Nov '25" or "Apr–May '26"
  startMonth: string; // "YYYY-MM"
  endMonth: string; // "YYYY-MM"
  yearMonth: string; // billing month "YYYY-MM" (used for FY filtering)
  billDate: string; // raw DD/MM/YYYY if present
  months: SolarMonthEntry[];
  totalSolar: number; // kWh generated in cycle
  exportedSolar: number; // kWh exported to grid
  selfConsumedSolar: number; // kWh generated & consumed directly
  imported: number; // kWh imported from grid
  totalConsumed: number; // kWh total household consumption
  totalPricable: number; // kWh net pricable units (from sheet)
  netGridUnits: number; // imported - exportedSolar (positive = net import, negative = net export)
  isNetExporter: boolean; // true when exportedSolar > imported
  billPrice: number; // Rs. absolute bill or credit amount from sheet
  netBillPaid: number; // Rs. positive = paid to utility, negative = credit earned
  totalConsumePrice: number; // Rs. hypothetical bill without solar
  savings: number; // Rs. actual savings
  solarCoveragePct: number; // (totalSolar / totalConsumed) * 100
  selfConsumptionPct: number; // (selfConsumedSolar / totalSolar) * 100
  savingsRatePct: number; // (savings / totalConsumePrice) * 100
};

export type SolarCalendarMonth = {
  yearMonth: string; // "YYYY-MM"
  label: string; // e.g. "Apr '26"
  solarKwh: number;
  partial: boolean;
};

export type ParsedSolarSheet = {
  cycles: SolarBillingCycle[];
  calendarMonths: SolarCalendarMonth[];
  sheetReportedTotalSavings?: number;
};

const DEFAULT_SOLAR_SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1CQOXLF164gwzqIT2nzOAccOONiKmUHr8FYBlH0mzXPE/gviz/tq?tqx=out:csv&gid=0";

export const SOLAR_SHEET_VIEW_URL =
  "https://docs.google.com/spreadsheets/d/1CQOXLF164gwzqIT2nzOAccOONiKmUHr8FYBlH0mzXPE/edit?gid=0#gid=0";

const MONTH_NAME_TO_NUM: Record<string, string> = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

/** Minimal RFC-4180 CSV line parser that handles quoted commas like "34,755". */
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

function parseNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const cleaned = raw.replace(/,/g, "").replace(/Rs\.?/i, "").trim();
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

function parseMonthLabelToYM(raw: string): string | null {
  const match = raw.trim().match(/^([A-Za-z]{3,9})\s+(\d{4})$/);
  if (!match) return null;
  const mm = MONTH_NAME_TO_NUM[match[1].toLowerCase()];
  if (!mm) return null;
  return `${match[2]}-${mm}`;
}

function parseBillDateToYM(raw: string): string | null {
  // Expected DD/MM/YYYY (e.g. "10/11/2025", "09/12/2026")
  const match = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const mm = Number(match[2]);
  const yyyy = match[3];
  if (mm < 1 || mm > 12) return null;
  return `${yyyy}-${String(mm).padStart(2, "0")}`;
}

function formatYMShort(ym: string): string {
  const [y, m] = ym.split("-");
  const idx = Number(m) - 1;
  const mon = SHORT_MONTHS[idx] || m;
  return `${mon} '${y.slice(2)}`;
}

function formatCycleLabel(startYM: string, endYM: string): string {
  if (startYM === endYM) return formatYMShort(startYM);
  const [sy, sm] = startYM.split("-");
  const [ey, em] = endYM.split("-");
  const sMon = SHORT_MONTHS[Number(sm) - 1] || sm;
  const eMon = SHORT_MONTHS[Number(em) - 1] || em;
  if (sy === ey) {
    return `${sMon}–${eMon} '${ey.slice(2)}`;
  }
  return `${sMon} '${sy.slice(2)}–${eMon} '${ey.slice(2)}`;
}

type RawCycleDraft = {
  months: SolarMonthEntry[];
  billDate: string;
  totalSolar: number;
  exportedSolar: number;
  imported: number;
  totalConsumed: number;
  totalPricable: number;
  billPrice: number;
  totalConsumePrice: number;
  savings: number;
};

/**
 * Parses the Solar Performance Google Sheet CSV.
 *
 * Sheet layout (values appended in chronological order):
 *  - col[0]: Calendar month label (e.g. "Sep 2025")
 *  - col[2]: Partial calendar-month solar generation (kWh)
 *  - col[3]: Billing cycle Total Solar (kWh) — marks the start of a billing cycle block
 *  - col[4]: Exported Solar (kWh)
 *  - col[6]: Imported from grid (kWh)
 *  - col[7]: Total Consumed (kWh)
 *  - col[8]: Total Pricable units (kWh)
 *  - col[9]: Utility Bill / Credit Price (Rs.)
 *  - col[11]: Total Consume Price without solar (Rs.)
 *  - col[12]: Savings (Rs.)
 *  - col[14]: Bill / meter reading date (DD/MM/YYYY), may sit on any row of the cycle block
 *  - col[16]: Optional sheet-level cumulative savings cell
 */
export function parseSolarSheetCsv(csvText: string): ParsedSolarSheet {
  const lines = csvText.split(/\r?\n/);
  const drafts: RawCycleDraft[] = [];
  const calendarMonthMap = new Map<string, number>();
  let sheetReportedTotalSavings: number | undefined;
  let current: RawCycleDraft | null = null;

  for (const rawLine of lines) {
    if (!rawLine.trim()) continue;
    const cols = parseCsvLine(rawLine);

    // Skip header row
    if (
      (cols[2] || "").toLowerCase().includes("total solar") ||
      (cols[4] || "").toLowerCase().includes("exported")
    ) {
      continue;
    }

    // Optional sheet total cell in col[16]
    const maybeTotal = parseNumber(cols[16]);
    if (maybeTotal !== null && maybeTotal > 0 && sheetReportedTotalSavings === undefined) {
      sheetReportedTotalSavings = maybeTotal;
    }

    const monthLabel = (cols[0] || "").trim();
    const ym = parseMonthLabelToYM(monthLabel);
    const partialSolar = parseNumber(cols[2]);

    const cycleTotalSolar = parseNumber(cols[3]);
    const exportedSolar = parseNumber(cols[4]);
    const imported = parseNumber(cols[6]);
    const totalConsumed = parseNumber(cols[7]);
    const totalPricable = parseNumber(cols[8]);
    const billPrice = parseNumber(cols[9]);
    const totalConsumePrice = parseNumber(cols[11]);
    const savings = parseNumber(cols[12]);
    const rawDate = (cols[14] || "").trim();

    const hasCycleSummary =
      cycleTotalSolar !== null ||
      exportedSolar !== null ||
      imported !== null ||
      totalConsumed !== null ||
      savings !== null;

    // Accumulate calendar-month solar generation from col[0] + col[2]
    if (ym && partialSolar !== null && partialSolar > 0) {
      calendarMonthMap.set(ym, (calendarMonthMap.get(ym) || 0) + partialSolar);
    }

    if (hasCycleSummary) {
      // Finalize previous cycle and start a new one
      if (current) {
        drafts.push(current);
      }
      current = {
        months:
          ym && partialSolar !== null
            ? [{ monthLabel, yearMonth: ym, solarKwh: partialSolar }]
            : ym
            ? [{ monthLabel, yearMonth: ym, solarKwh: 0 }]
            : [],
        billDate: rawDate,
        totalSolar: cycleTotalSolar ?? partialSolar ?? 0,
        exportedSolar: exportedSolar ?? 0,
        imported: imported ?? 0,
        totalConsumed: totalConsumed ?? 0,
        totalPricable: totalPricable ?? 0,
        billPrice: billPrice ?? 0,
        totalConsumePrice: totalConsumePrice ?? 0,
        savings: savings ?? 0,
      };
    } else if (current) {
      // Continuation row inside the current billing cycle
      if (rawDate && !current.billDate) {
        current.billDate = rawDate;
      }
      if (ym && partialSolar !== null && partialSolar > 0) {
        current.months.push({ monthLabel, yearMonth: ym, solarKwh: partialSolar });
      }
    }
  }

  if (current) {
    drafts.push(current);
  }

  const cycles: SolarBillingCycle[] = drafts.map((d, idx) => {
    const startMonth = d.months[0]?.yearMonth || "2025-01";
    const endMonth = d.months[d.months.length - 1]?.yearMonth || startMonth;
    const billYM = parseBillDateToYM(d.billDate) || endMonth;

    // Derive totalSolar from partial months if col[3] was omitted
    const sumPartial = d.months.reduce((acc, m) => acc + m.solarKwh, 0);
    const totalSolar = d.totalSolar > 0 ? d.totalSolar : sumPartial;
    const selfConsumedSolar = Math.max(0, totalSolar - d.exportedSolar);
    const totalConsumed =
      d.totalConsumed > 0 ? d.totalConsumed : d.imported + selfConsumedSolar;

    const netGridUnits = d.imported - d.exportedSolar;
    const isNetExporter = d.exportedSolar > d.imported;
    const netBillPaid = isNetExporter ? -d.billPrice : d.billPrice;

    const savings =
      d.savings !== 0
        ? d.savings
        : d.totalConsumePrice > 0
        ? d.totalConsumePrice - netBillPaid
        : 0;

    const solarCoveragePct =
      totalConsumed > 0 ? (totalSolar / totalConsumed) * 100 : 0;
    const selfConsumptionPct =
      totalSolar > 0 ? (selfConsumedSolar / totalSolar) * 100 : 0;
    const savingsRatePct =
      d.totalConsumePrice > 0 ? (savings / d.totalConsumePrice) * 100 : 0;

    return {
      id: `solar-cycle-${idx + 1}-${billYM}`,
      label: formatCycleLabel(startMonth, endMonth),
      startMonth,
      endMonth,
      yearMonth: billYM,
      billDate: d.billDate,
      months: d.months,
      totalSolar,
      exportedSolar: d.exportedSolar,
      selfConsumedSolar,
      imported: d.imported,
      totalConsumed,
      totalPricable: d.totalPricable,
      netGridUnits,
      isNetExporter,
      billPrice: d.billPrice,
      netBillPaid,
      totalConsumePrice: d.totalConsumePrice,
      savings,
      solarCoveragePct,
      selfConsumptionPct,
      savingsRatePct,
    };
  });

  const sortedCalMonths = Array.from(calendarMonthMap.entries()).sort((a, b) =>
    a[0].localeCompare(b[0])
  );
  const lastYM = sortedCalMonths[sortedCalMonths.length - 1]?.[0];

  const calendarMonths: SolarCalendarMonth[] = sortedCalMonths.map(
    ([ym, solarKwh], idx) => ({
      yearMonth: ym,
      label: formatYMShort(ym),
      solarKwh,
      // First and last calendar months in the sheet are typically partial billing spans
      partial: idx === 0 || ym === lastYM,
    })
  );

  return {
    cycles,
    calendarMonths,
    sheetReportedTotalSavings,
  };
}

export async function getSolarPerformanceReadOnly(): Promise<{
  cycles: SolarBillingCycle[];
  calendarMonths: SolarCalendarMonth[];
  connected: boolean;
  fetchedAt: string;
}> {
  const url = process.env.SOLAR_SHEET_CSV_URL || DEFAULT_SOLAR_SHEET_CSV_URL;
  const fetchedAt = new Date().toISOString();

  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) {
      console.error(`Failed to fetch Solar Performance sheet: HTTP ${res.status}`);
      return { cycles: [], calendarMonths: [], connected: false, fetchedAt };
    }
    const text = await res.text();
    const parsed = parseSolarSheetCsv(text);
    return {
      cycles: parsed.cycles,
      calendarMonths: parsed.calendarMonths,
      connected: parsed.cycles.length > 0,
      fetchedAt,
    };
  } catch (err) {
    console.error("Error fetching Solar Performance Google Sheet:", err);
    return { cycles: [], calendarMonths: [], connected: false, fetchedAt };
  }
}
