import { yearMonthToFY } from "./analytics";
import type { SolarBillingCycle, SolarCalendarMonth } from "./solar-sheets";

export type SolarCycleChartPoint = SolarBillingCycle & {
  cumulativeSavings: number;
  cumulativeSolar: number;
  billPaidOnly: number; // positive Rs. paid (0 if net exporter)
  creditEarnedOnly: number; // positive Rs. credit (0 if net importer)
};

export type SolarKpis = {
  cycleCount: number;
  totalSavings: number;
  avgSavingsPerCycle: number;
  totalConsumePrice: number;
  totalNetBillPaid: number;
  totalBillsPaid: number;
  totalCreditsEarned: number;
  overallSavingsRatePct: number;
  totalSolarKwh: number;
  avgSolarPerCycle: number;
  totalExportedKwh: number;
  totalSelfConsumedKwh: number;
  totalImportedKwh: number;
  totalConsumedKwh: number;
  solarCoveragePct: number;
  exportSharePct: number;
  selfUseSharePct: number;
  netExportCycles: number;
  effectiveCostPerKwh: number;
  hypotheticalCostPerKwh: number;
  bestSavingsCycle?: SolarBillingCycle;
  bestSolarCycle?: SolarBillingCycle;
  dateRangeLabel: string;
};

export type SolarDashboardSummary = {
  kpis: SolarKpis;
  cycleSeries: SolarCycleChartPoint[];
  calendarMonths: SolarCalendarMonth[];
};

export function getSolarAvailableFYs(cycles: SolarBillingCycle[]): string[] {
  const fys = new Set<string>();
  for (const c of cycles) {
    if (c.yearMonth) {
      fys.add(yearMonthToFY(c.yearMonth));
    }
  }
  return Array.from(fys).sort((a, b) => b.localeCompare(a));
}

export function buildSolarDashboard(
  allCycles: SolarBillingCycle[],
  allCalendarMonths: SolarCalendarMonth[],
  selectedFY: string
): SolarDashboardSummary {
  const filteredCycles = allCycles.filter(
    (c) => selectedFY === "ALL" || yearMonthToFY(c.yearMonth) === selectedFY
  );

  const filteredCalendarMonths = allCalendarMonths.filter(
    (m) => selectedFY === "ALL" || yearMonthToFY(m.yearMonth) === selectedFY
  );

  let runningSavings = 0;
  let runningSolar = 0;

  const cycleSeries: SolarCycleChartPoint[] = filteredCycles.map((c) => {
    runningSavings += c.savings;
    runningSolar += c.totalSolar;
    return {
      ...c,
      cumulativeSavings: runningSavings,
      cumulativeSolar: runningSolar,
      billPaidOnly: c.isNetExporter ? 0 : c.billPrice,
      creditEarnedOnly: c.isNetExporter ? c.billPrice : 0,
    };
  });

  const cycleCount = filteredCycles.length;
  const totalSavings = filteredCycles.reduce((s, c) => s + c.savings, 0);
  const totalConsumePrice = filteredCycles.reduce((s, c) => s + c.totalConsumePrice, 0);
  const totalNetBillPaid = filteredCycles.reduce((s, c) => s + c.netBillPaid, 0);
  const totalBillsPaid = filteredCycles.reduce(
    (s, c) => s + (c.isNetExporter ? 0 : c.billPrice),
    0
  );
  const totalCreditsEarned = filteredCycles.reduce(
    (s, c) => s + (c.isNetExporter ? c.billPrice : 0),
    0
  );

  const totalSolarKwh = filteredCycles.reduce((s, c) => s + c.totalSolar, 0);
  const totalExportedKwh = filteredCycles.reduce((s, c) => s + c.exportedSolar, 0);
  const totalSelfConsumedKwh = filteredCycles.reduce(
    (s, c) => s + c.selfConsumedSolar,
    0
  );
  const totalImportedKwh = filteredCycles.reduce((s, c) => s + c.imported, 0);
  const totalConsumedKwh = filteredCycles.reduce((s, c) => s + c.totalConsumed, 0);
  const netExportCycles = filteredCycles.filter((c) => c.isNetExporter).length;

  const avgSavingsPerCycle = cycleCount > 0 ? totalSavings / cycleCount : 0;
  const avgSolarPerCycle = cycleCount > 0 ? totalSolarKwh / cycleCount : 0;
  const overallSavingsRatePct =
    totalConsumePrice > 0 ? (totalSavings / totalConsumePrice) * 100 : 0;
  const solarCoveragePct =
    totalConsumedKwh > 0 ? (totalSolarKwh / totalConsumedKwh) * 100 : 0;
  const exportSharePct =
    totalSolarKwh > 0 ? (totalExportedKwh / totalSolarKwh) * 100 : 0;
  const selfUseSharePct =
    totalSolarKwh > 0 ? (totalSelfConsumedKwh / totalSolarKwh) * 100 : 0;

  const effectiveCostPerKwh =
    totalConsumedKwh > 0 ? totalNetBillPaid / totalConsumedKwh : 0;
  const hypotheticalCostPerKwh =
    totalConsumedKwh > 0 ? totalConsumePrice / totalConsumedKwh : 0;

  const bestSavingsCycle =
    filteredCycles.length > 0
      ? filteredCycles.reduce((best, cur) =>
          cur.savings > best.savings ? cur : best
        )
      : undefined;

  const bestSolarCycle =
    filteredCycles.length > 0
      ? filteredCycles.reduce((best, cur) =>
          cur.totalSolar > best.totalSolar ? cur : best
        )
      : undefined;

  const first = filteredCycles[0];
  const last = filteredCycles[filteredCycles.length - 1];
  const dateRangeLabel =
    first && last
      ? first.id === last.id
        ? first.label
        : `${first.months[0]?.monthLabel || first.label} – ${
            last.months[last.months.length - 1]?.monthLabel || last.label
          }`
      : "No cycles";

  return {
    kpis: {
      cycleCount,
      totalSavings,
      avgSavingsPerCycle,
      totalConsumePrice,
      totalNetBillPaid,
      totalBillsPaid,
      totalCreditsEarned,
      overallSavingsRatePct,
      totalSolarKwh,
      avgSolarPerCycle,
      totalExportedKwh,
      totalSelfConsumedKwh,
      totalImportedKwh,
      totalConsumedKwh,
      solarCoveragePct,
      exportSharePct,
      selfUseSharePct,
      netExportCycles,
      effectiveCostPerKwh,
      hypotheticalCostPerKwh,
      bestSavingsCycle,
      bestSolarCycle,
      dateRangeLabel,
    },
    cycleSeries,
    calendarMonths: filteredCalendarMonths,
  };
}
