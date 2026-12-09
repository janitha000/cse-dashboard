import type {
  FinancialMonthCapital,
  FinancialMonthIncome,
} from "./financials-sheets";

export type SalaryScope = "household" | "janitha" | "vindya";

export type AllocationSlice = {
  key: string;
  name: string;
  value: number;
  pct: number;
  color: string;
};

export type IncomeSourceSlice = {
  key: string;
  name: string;
  value: number;
  pct: number;
  color: string;
};

export type CapitalSeriesPoint = FinancialMonthCapital & {
  momChange: number;
  momChangePct: number;
};

export type IncomeSeriesPoint = FinancialMonthIncome & {
  activeSalaryLkr: number;
  activeSalaryUsd: number;
  combinedIncomeLkr: number;
};

export type FinancialsKpis = {
  // Net Worth
  latestNetWorth: number;
  latestCapitalLabel: string;
  netWorthChange: number;
  netWorthChangePct: number;
  capitalMonthCount: number;
  // Passive / Investment Income
  totalPassive: number;
  avgMonthlyPassive: number;
  passiveMonthCount: number;
  bestPassiveMonth?: { label: string; amount: number };
  // Other Income (apart from Passive Income, e.g. Severance / One-Off)
  totalOtherIncome: number;
  totalOtherIncomeUsd: number;
  otherIncomeMonthCount: number;
  // Active Salary (scoped to household / janitha / vindya)
  totalSalaryLkr: number;
  totalSalaryUsd: number;
  avgMonthlySalaryLkr: number;
  avgMonthlySalaryUsd: number;
  // Combined
  totalCombinedIncome: number;
  passiveSharePct: number;
};

export type FinancialsSummary = {
  kpis: FinancialsKpis;
  incomeSeries: IncomeSeriesPoint[];
  capitalSeries: CapitalSeriesPoint[];
  passiveSourceSlices: IncomeSourceSlice[];
  allocationSlices: AllocationSlice[];
  latestCapital?: FinancialMonthCapital;
};

const PASSIVE_COLORS: Record<string, { name: string; color: string }> = {
  lkrFd: { name: "LKR FDs & MM", color: "#3B5BDB" },
  calUt: { name: "CAL Unit Trusts", color: "#20C997" },
  tBill: { name: "Treasury Bills", color: "#F59F00" },
  usdFd: { name: "USD FDs", color: "#7950F2" },
  dividends: { name: "Dividends", color: "#15AABF" },
  ndbWealth: { name: "NDB Wealth", color: "#FD7E14" },
  stockMarket: { name: "Stock Realized", color: "#FA5252" },
  savingPlanner: { name: "Saving Planner", color: "#868E96" },
  severanceOther: { name: "Severance / Other", color: "#E64980" },
};

const ASSET_COLORS: Record<string, { name: string; color: string }> = {
  ndbUsdFd: { name: "NDB USD FD", color: "#7950F2" },
  ndbLkrFd: { name: "NDB LKR FD", color: "#3B5BDB" },
  ndbSavings: { name: "NDB Savings", color: "#748FFC" },
  ndbTotal: { name: "NDB Bank", color: "#3B5BDB" },
  stockMarket: { name: "Stock Market (CSE)", color: "#20C997" },
  calUt: { name: "CAL Unit Trusts", color: "#15AABF" },
  treasuryBills: { name: "Treasury Bills", color: "#F59F00" },
  ndbWealth: { name: "NDB Wealth", color: "#FD7E14" },
  commercial: { name: "Commercial Bank", color: "#868E96" },
};

export function buildFinancialsDashboard(
  allIncome: FinancialMonthIncome[],
  allCapital: FinancialMonthCapital[],
  selectedFY: string,
  salaryScope: SalaryScope
): FinancialsSummary {
  const scopedIncome = allIncome.filter(
    (m) => selectedFY === "ALL" || m.fy === selectedFY
  );
  const scopedCapital = allCapital.filter(
    (m) => selectedFY === "ALL" || m.fy === selectedFY
  );

  // If selectedFY has no capital rows (e.g. FY 23/24), fallback latest snapshot to overall latest for display clarity,
  // while keeping capitalSeries scoped to the selected FY.
  const capitalSeries: CapitalSeriesPoint[] = scopedCapital.map((m, idx) => {
    // Find previous chronological month (even across FY boundary)
    const globalIdx = allCapital.findIndex((c) => c.yearMonth === m.yearMonth);
    const prev = globalIdx > 0 ? allCapital[globalIdx - 1] : idx > 0 ? scopedCapital[idx - 1] : undefined;
    const momChange = prev ? m.totalNetWorth - prev.totalNetWorth : 0;
    const momChangePct =
      prev && prev.totalNetWorth > 0 ? (momChange / prev.totalNetWorth) * 100 : 0;
    return {
      ...m,
      momChange,
      momChangePct,
    };
  });

  const incomeSeries: IncomeSeriesPoint[] = scopedIncome.map((m) => {
    const activeSalaryLkr =
      salaryScope === "janitha"
        ? m.salaryJanithaLkr
        : salaryScope === "vindya"
        ? m.salaryVindyaLkr
        : m.salaryTotalLkr;
    const activeSalaryUsd =
      salaryScope === "janitha"
        ? m.salaryJanithaUsd
        : salaryScope === "vindya"
        ? m.salaryVindyaUsd
        : m.salaryTotalUsd;
    return {
      ...m,
      activeSalaryLkr,
      activeSalaryUsd,
      combinedIncomeLkr: m.totalOtherAndPassive + activeSalaryLkr,
    };
  });

  const latestCapital = scopedCapital[scopedCapital.length - 1];
  const firstCapital = scopedCapital[0];
  const latestNetWorth = latestCapital?.totalNetWorth ?? 0;

  // Net worth change across the selected FY (or from previous FY close if available)
  let baseCapital = firstCapital;
  if (firstCapital && selectedFY !== "ALL") {
    const gIdx = allCapital.findIndex((c) => c.yearMonth === firstCapital.yearMonth);
    if (gIdx > 0) baseCapital = allCapital[gIdx - 1];
  }
  const netWorthChange =
    latestCapital && baseCapital
      ? latestCapital.totalNetWorth - baseCapital.totalNetWorth
      : 0;
  const netWorthChangePct =
    baseCapital && baseCapital.totalNetWorth > 0
      ? (netWorthChange / baseCapital.totalNetWorth) * 100
      : 0;

  const totalPassive = incomeSeries.reduce((s, m) => s + m.totalPassive, 0);
  const totalOtherIncome = incomeSeries.reduce((s, m) => s + m.severanceOther, 0);
  const totalOtherIncomeUsd = incomeSeries.reduce(
    (s, m) => s + m.severanceOtherUsd,
    0
  );
  const otherIncomeMonthCount = incomeSeries.filter(
    (m) => m.severanceOther > 0
  ).length;
  const passiveActiveMonths = incomeSeries.filter((m) => m.totalPassive > 0);
  const avgMonthlyPassive =
    passiveActiveMonths.length > 0
      ? totalPassive / passiveActiveMonths.length
      : 0;

  const bestPassiveRow =
    passiveActiveMonths.length > 0
      ? passiveActiveMonths.reduce((best, cur) =>
          cur.totalPassive > best.totalPassive ? cur : best
        )
      : undefined;

  const totalSalaryLkr = incomeSeries.reduce((s, m) => s + m.activeSalaryLkr, 0);
  const totalSalaryUsd = incomeSeries.reduce((s, m) => s + m.activeSalaryUsd, 0);
  const salaryActiveMonths = incomeSeries.filter((m) => m.activeSalaryLkr > 0);
  const avgMonthlySalaryLkr =
    salaryActiveMonths.length > 0
      ? totalSalaryLkr / salaryActiveMonths.length
      : 0;
  const avgMonthlySalaryUsd =
    salaryActiveMonths.length > 0
      ? totalSalaryUsd / salaryActiveMonths.length
      : 0;

  const totalCombinedIncome = totalPassive + totalOtherIncome + totalSalaryLkr;
  const passiveSharePct =
    totalCombinedIncome > 0
      ? (totalPassive / totalCombinedIncome) * 100
      : 0;

  // Pure Passive / Investment income source breakdown (apart from Other Income)
  const sourceSums: Record<string, number> = {
    lkrFd: incomeSeries.reduce((s, m) => s + m.lkrFd, 0),
    calUt: incomeSeries.reduce((s, m) => s + m.calUt, 0),
    tBill: incomeSeries.reduce((s, m) => s + m.tBill, 0),
    usdFd: incomeSeries.reduce((s, m) => s + m.usdFd, 0),
    dividends: incomeSeries.reduce((s, m) => s + m.dividends, 0),
    ndbWealth: incomeSeries.reduce((s, m) => s + m.ndbWealth, 0),
    stockMarket: incomeSeries.reduce((s, m) => s + m.stockMarket, 0),
    savingPlanner: incomeSeries.reduce((s, m) => s + m.savingPlanner, 0),
  };

  const passiveGrandTotal = Object.values(sourceSums).reduce((s, v) => s + v, 0);
  const passiveSourceSlices: IncomeSourceSlice[] = Object.entries(sourceSums)
    .filter(([, v]) => v > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([key, value]) => ({
      key,
      name: PASSIVE_COLORS[key]?.name || key,
      value,
      pct: passiveGrandTotal > 0 ? (value / passiveGrandTotal) * 100 : 0,
      color: PASSIVE_COLORS[key]?.color || "#868E96",
    }));

  // Asset Allocation from latest available capital snapshot in scope
  const allocationSlices: AllocationSlice[] = [];
  if (latestCapital) {
    const entries: Array<[string, number]> = latestCapital.hasNdbBreakdown
      ? [
          ["ndbUsdFd", latestCapital.ndbUsdFd],
          ["ndbLkrFd", latestCapital.ndbLkrFd],
          ["ndbSavings", latestCapital.ndbSavings],
          ["stockMarket", latestCapital.stockMarket],
          ["calUt", latestCapital.calUt],
          ["treasuryBills", latestCapital.treasuryBills],
          ["ndbWealth", latestCapital.ndbWealth],
          ["commercial", latestCapital.commercial],
        ]
      : [
          ["ndbTotal", latestCapital.ndbTotal],
          ["stockMarket", latestCapital.stockMarket],
          ["calUt", latestCapital.calUt],
          ["treasuryBills", latestCapital.treasuryBills],
          ["ndbWealth", latestCapital.ndbWealth],
          ["commercial", latestCapital.commercial],
        ];

    const allocTotal = entries.reduce((s, [, v]) => s + v, 0);
    for (const [key, value] of entries.filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])) {
      allocationSlices.push({
        key,
        name: ASSET_COLORS[key]?.name || key,
        value,
        pct: allocTotal > 0 ? (value / allocTotal) * 100 : 0,
        color: ASSET_COLORS[key]?.color || "#868E96",
      });
    }
  }

  return {
    kpis: {
      latestNetWorth,
      latestCapitalLabel: latestCapital?.label || "No snapshot",
      netWorthChange,
      netWorthChangePct,
      capitalMonthCount: scopedCapital.length,
      totalPassive,
      avgMonthlyPassive,
      passiveMonthCount: passiveActiveMonths.length,
      bestPassiveMonth: bestPassiveRow
        ? { label: bestPassiveRow.label, amount: bestPassiveRow.totalPassive }
        : undefined,
      totalOtherIncome,
      totalOtherIncomeUsd,
      otherIncomeMonthCount,
      totalSalaryLkr,
      totalSalaryUsd,
      avgMonthlySalaryLkr,
      avgMonthlySalaryUsd,
      totalCombinedIncome,
      passiveSharePct,
    },
    incomeSeries,
    capitalSeries,
    passiveSourceSlices,
    allocationSlices,
    latestCapital,
  };
}
