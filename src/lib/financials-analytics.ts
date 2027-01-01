import type {
  FinancialMonthCapital,
  FinancialMonthIncome,
} from "./financials-sheets";
import type { LoansDBState } from "./types";

export const DEFAULT_FIXED_MONTHLY_EXPENSE = 500_000;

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
  rolling3mMomAvg: number;
  // Allocation % shares (0..100) for 100% stacked view
  ndbPct: number;
  calUtPct: number;
  stockMarketPct: number;
  treasuryBillsPct: number;
  commercialPct: number;
  ndbWealthPct: number;
  // Cross-referenced passive income & annualized yield on net worth
  monthlyPassive: number;
  annualizedYieldPct: number | null;
  rolling3mYieldPct: number | null;
};

export type AssetContribution = {
  key: string;
  name: string;
  color: string;
  startValue: number;
  endValue: number;
  delta: number;
  deltaPct: number | null;
};

export type NetWorthStats = {
  avgMomChange: number;
  positiveMomMonths: number;
  totalMomMonths: number;
  bestMomMonth?: { label: string; amount: number; pct: number };
  worstMomMonth?: { label: string; amount: number; pct: number };
  avgAnnualizedYieldPct: number | null;
  baseCapitalLabel?: string;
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

export type PassiveGrowthPeriodRow = {
  key: string; // e.g. "2023/2024" or "2025"
  label: string; // short chart label, e.g. "FY 23/24" or "2025"
  fullLabel: string; // table label, e.g. "FY 2023/2024" or "2025"
  months: number;
  isPartial: boolean;
  totalPassive: number;
  monthlyAvg: number;
  annualized: number;
  yoyGrowthPct: number | null;
  avgCapital: number | null;
  capitalMonthCount: number;
  annualizedYieldPct: number | null;
  // Top source breakdown for tooltips
  lkrFd: number;
  usdFd: number;
  calUt: number;
  tBill: number;
  dividends: number;
  otherPassive: number;
};

export type PassiveGrowthSummary = {
  allTimeTotal: number;
  allTimeMonths: number;
  allTimeMonthlyAvg: number;
  firstMonthLabel: string;
  lastMonthLabel: string;
  firstPeriodMonthlyAvg: number;
  latestPeriodMonthlyAvg: number;
  runRateGrowthPct: number | null;
  cagrPct: number | null;
  cagrYears: number;
  latestYieldPct: number | null;
  latestYieldPeriodLabel: string;
  excludedSalaryTotal: number;
  excludedOtherTotal: number;
  trackedNwDelta: number;
  trackedPassiveDuringNw: number;
  passiveShareOfNwGrowthPct: number | null;
  trackedNwWindowLabel: string;
  fyRows: PassiveGrowthPeriodRow[];
  cyRows: PassiveGrowthPeriodRow[];
};

export type FinancialsSummary = {
  kpis: FinancialsKpis;
  incomeSeries: IncomeSeriesPoint[];
  capitalSeries: CapitalSeriesPoint[];
  passiveSourceSlices: IncomeSourceSlice[];
  allocationSlices: AllocationSlice[];
  categoryAllocationSlices: AllocationSlice[];
  assetContributions: AssetContribution[];
  netWorthStats: NetWorthStats;
  passiveGrowth: PassiveGrowthSummary;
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

  // Build passive income lookup by yearMonth across all months for yield calculation
  const passiveByMonth = new Map<string, number>();
  for (const inc of allIncome) {
    passiveByMonth.set(inc.yearMonth, inc.totalPassive);
  }

  // If selectedFY has no capital rows (e.g. FY 23/24), fallback latest snapshot to overall latest for display clarity,
  // while keeping capitalSeries scoped to the selected FY.
  const rawCapitalSeries = scopedCapital.map((m, idx) => {
    // Find previous chronological month (even across FY boundary)
    const globalIdx = allCapital.findIndex((c) => c.yearMonth === m.yearMonth);
    const prev = globalIdx > 0 ? allCapital[globalIdx - 1] : idx > 0 ? scopedCapital[idx - 1] : undefined;
    const momChange = prev ? m.totalNetWorth - prev.totalNetWorth : 0;
    const momChangePct =
      prev && prev.totalNetWorth > 0 ? (momChange / prev.totalNetWorth) * 100 : 0;
    const total = m.totalNetWorth > 0 ? m.totalNetWorth : 0;
    const pctOf = (v: number) => (total > 0 ? (v / total) * 100 : 0);
    const monthlyPassive = passiveByMonth.get(m.yearMonth) ?? 0;
    const annualizedYieldPct =
      total > 0 && monthlyPassive > 0 ? ((monthlyPassive * 12) / total) * 100 : null;

    return {
      ...m,
      momChange,
      momChangePct,
      ndbPct: pctOf(m.ndbTotal),
      calUtPct: pctOf(m.calUt),
      stockMarketPct: pctOf(m.stockMarket),
      treasuryBillsPct: pctOf(m.treasuryBills),
      commercialPct: pctOf(m.commercial),
      ndbWealthPct: pctOf(m.ndbWealth),
      monthlyPassive,
      annualizedYieldPct,
    };
  });

  const capitalSeries: CapitalSeriesPoint[] = rawCapitalSeries.map((m, idx) => {
    const winStart = Math.max(0, idx - 2);
    const windowSlice = rawCapitalSeries.slice(winStart, idx + 1);
    const momWindow = windowSlice.filter((_, wIdx) => {
      const actualIdx = winStart + wIdx;
      return actualIdx > 0 || m.momChange !== 0;
    });
    const rolling3mMomAvg =
      momWindow.length > 0
        ? momWindow.reduce((s, x) => s + x.momChange, 0) / momWindow.length
        : 0;

    const yieldWindow = windowSlice
      .map((x) => x.annualizedYieldPct)
      .filter((v): v is number => v !== null);
    const rolling3mYieldPct =
      yieldWindow.length > 0
        ? yieldWindow.reduce((s, v) => s + v, 0) / yieldWindow.length
        : null;

    return {
      ...m,
      rolling3mMomAvg,
      rolling3mYieldPct,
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

  // Asset Category Allocation (strategic grouping) from latest snapshot
  const categoryAllocationSlices: AllocationSlice[] = [];
  if (latestCapital) {
    const catEntries: Array<{ key: string; name: string; color: string; value: number }> =
      latestCapital.hasNdbBreakdown
        ? [
            {
              key: "lkrFixed",
              name: "LKR FDs & T-Bills",
              color: "#3B5BDB",
              value: latestCapital.ndbLkrFd + latestCapital.treasuryBills,
            },
            {
              key: "usdFixed",
              name: "USD Fixed Deposits",
              color: "#7950F2",
              value: latestCapital.ndbUsdFd,
            },
            {
              key: "unitTrusts",
              name: "Unit Trusts & Wealth",
              color: "#15AABF",
              value: latestCapital.calUt + latestCapital.ndbWealth,
            },
            {
              key: "equities",
              name: "Equities (CSE)",
              color: "#20C997",
              value: latestCapital.stockMarket,
            },
            {
              key: "cash",
              name: "Cash & Savings",
              color: "#868E96",
              value: latestCapital.ndbSavings + latestCapital.commercial,
            },
          ]
        : [
            {
              key: "bankDeposits",
              name: "Bank Deposits",
              color: "#3B5BDB",
              value: latestCapital.ndbTotal + latestCapital.commercial,
            },
            {
              key: "unitTrusts",
              name: "Unit Trusts & Wealth",
              color: "#15AABF",
              value: latestCapital.calUt + latestCapital.ndbWealth,
            },
            {
              key: "tBills",
              name: "Treasury Bills",
              color: "#F59F00",
              value: latestCapital.treasuryBills,
            },
            {
              key: "equities",
              name: "Equities (CSE)",
              color: "#20C997",
              value: latestCapital.stockMarket,
            },
          ];

    const catTotal = catEntries.reduce((s, e) => s + e.value, 0);
    for (const e of catEntries.filter((x) => x.value > 0).sort((a, b) => b.value - a.value)) {
      categoryAllocationSlices.push({
        key: e.key,
        name: e.name,
        color: e.color,
        value: e.value,
        pct: catTotal > 0 ? (e.value / catTotal) * 100 : 0,
      });
    }
  }

  // Period Growth Attribution by Asset (baseCapital -> latestCapital)
  const assetContributions: AssetContribution[] = [];
  if (latestCapital && baseCapital && latestCapital.yearMonth !== baseCapital.yearMonth) {
    const keys: Array<{ key: keyof FinancialMonthCapital; colorKey: string }> = [
      { key: "ndbTotal", colorKey: "ndbTotal" },
      { key: "stockMarket", colorKey: "stockMarket" },
      { key: "calUt", colorKey: "calUt" },
      { key: "treasuryBills", colorKey: "treasuryBills" },
      { key: "ndbWealth", colorKey: "ndbWealth" },
      { key: "commercial", colorKey: "commercial" },
    ];
    for (const item of keys) {
      const startValue = Number(baseCapital[item.key]) || 0;
      const endValue = Number(latestCapital[item.key]) || 0;
      const delta = endValue - startValue;
      if (startValue === 0 && endValue === 0) continue;
      assetContributions.push({
        key: item.colorKey,
        name: ASSET_COLORS[item.colorKey]?.name || item.colorKey,
        color: ASSET_COLORS[item.colorKey]?.color || "#868E96",
        startValue,
        endValue,
        delta,
        deltaPct: startValue > 0 ? (delta / startValue) * 100 : null,
      });
    }
    assetContributions.sort((a, b) => b.delta - a.delta);
  }

  // Net Worth MoM & Yield summary stats
  const momPoints = capitalSeries.filter((c) => c.momChange !== 0);
  const avgMomChange =
    momPoints.length > 0
      ? momPoints.reduce((s, c) => s + c.momChange, 0) / momPoints.length
      : 0;
  const positiveMomMonths = momPoints.filter((c) => c.momChange > 0).length;
  const bestMomRow =
    momPoints.length > 0
      ? momPoints.reduce((best, cur) => (cur.momChange > best.momChange ? cur : best))
      : undefined;
  const worstMomRow =
    momPoints.length > 0
      ? momPoints.reduce((worst, cur) => (cur.momChange < worst.momChange ? cur : worst))
      : undefined;

  const yieldPoints = capitalSeries
    .map((c) => c.annualizedYieldPct)
    .filter((v): v is number => v !== null);
  const avgAnnualizedYieldPct =
    yieldPoints.length > 0
      ? yieldPoints.reduce((s, v) => s + v, 0) / yieldPoints.length
      : null;

  const netWorthStats: NetWorthStats = {
    avgMomChange,
    positiveMomMonths,
    totalMomMonths: momPoints.length,
    bestMomMonth: bestMomRow
      ? { label: bestMomRow.label, amount: bestMomRow.momChange, pct: bestMomRow.momChangePct }
      : undefined,
    worstMomMonth: worstMomRow
      ? { label: worstMomRow.label, amount: worstMomRow.momChange, pct: worstMomRow.momChangePct }
      : undefined,
    avgAnnualizedYieldPct,
    baseCapitalLabel: baseCapital?.label,
  };

  const passiveGrowth = buildPassiveGrowthSummary(allIncome, allCapital);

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
    categoryAllocationSlices,
    assetContributions,
    netWorthStats,
    passiveGrowth,
    latestCapital,
  };
}

function buildPeriodRows(
  passiveMonths: FinancialMonthIncome[],
  allCapital: FinancialMonthCapital[],
  mode: "fy" | "cy"
): PassiveGrowthPeriodRow[] {
  const incGroups = new Map<string, FinancialMonthIncome[]>();
  for (const m of passiveMonths) {
    const key = mode === "fy" ? m.fy : m.yearMonth.slice(0, 4);
    const list = incGroups.get(key) || [];
    list.push(m);
    incGroups.set(key, list);
  }

  const capGroups = new Map<string, FinancialMonthCapital[]>();
  for (const c of allCapital) {
    const key = mode === "fy" ? c.fy : c.yearMonth.slice(0, 4);
    const list = capGroups.get(key) || [];
    list.push(c);
    capGroups.set(key, list);
  }

  const sortedKeys = Array.from(incGroups.keys()).sort((a, b) =>
    a.localeCompare(b)
  );

  const rows: PassiveGrowthPeriodRow[] = [];
  for (let i = 0; i < sortedKeys.length; i++) {
    const key = sortedKeys[i];
    const items = incGroups.get(key) || [];
    const months = items.length;
    const totalPassive = items.reduce((s, m) => s + m.totalPassive, 0);
    const monthlyAvg = months > 0 ? totalPassive / months : 0;
    const annualized = monthlyAvg * 12;

    const prevAvg = i > 0 ? rows[i - 1].monthlyAvg : 0;
    const yoyGrowthPct =
      i > 0 && prevAvg > 0 ? ((monthlyAvg - prevAvg) / prevAvg) * 100 : null;

    const capItems = capGroups.get(key) || [];
    const avgCapital =
      capItems.length > 0
        ? capItems.reduce((s, c) => s + c.totalNetWorth, 0) / capItems.length
        : null;
    const annualizedYieldPct =
      avgCapital && avgCapital > 0 ? (annualized / avgCapital) * 100 : null;

    const lkrFd = items.reduce((s, m) => s + m.lkrFd, 0);
    const usdFd = items.reduce((s, m) => s + m.usdFd, 0);
    const calUt = items.reduce((s, m) => s + m.calUt, 0);
    const tBill = items.reduce((s, m) => s + m.tBill, 0);
    const dividends = items.reduce((s, m) => s + m.dividends, 0);
    const otherPassive = items.reduce(
      (s, m) => s + m.ndbWealth + m.stockMarket + m.savingPlanner,
      0
    );

    const shortLabel =
      mode === "fy" ? `FY ${key.slice(2, 4)}/${key.slice(7, 9)}` : key;
    const fullLabel = mode === "fy" ? `FY ${key}` : key;

    rows.push({
      key,
      label: shortLabel,
      fullLabel,
      months,
      isPartial: months < 12,
      totalPassive,
      monthlyAvg,
      annualized,
      yoyGrowthPct,
      avgCapital,
      capitalMonthCount: capItems.length,
      annualizedYieldPct,
      lkrFd,
      usdFd,
      calUt,
      tBill,
      dividends,
      otherPassive,
    });
  }

  return rows;
}

export function buildPassiveGrowthSummary(
  allIncome: FinancialMonthIncome[],
  allCapital: FinancialMonthCapital[]
): PassiveGrowthSummary {
  const passiveMonths = allIncome
    .filter((m) => m.totalPassive > 0)
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const allTimeTotal = passiveMonths.reduce((s, m) => s + m.totalPassive, 0);
  const allTimeMonths = passiveMonths.length;
  const allTimeMonthlyAvg =
    allTimeMonths > 0 ? allTimeTotal / allTimeMonths : 0;

  const excludedSalaryTotal = allIncome.reduce(
    (s, m) => s + m.salaryTotalLkr,
    0
  );
  const excludedOtherTotal = allIncome.reduce(
    (s, m) => s + m.severanceOther,
    0
  );

  const fyRows = buildPeriodRows(passiveMonths, allCapital, "fy");
  const cyRows = buildPeriodRows(passiveMonths, allCapital, "cy");

  const firstFy = fyRows[0];
  const latestFy = fyRows[fyRows.length - 1];
  const firstPeriodMonthlyAvg = firstFy?.monthlyAvg ?? 0;
  const latestPeriodMonthlyAvg = latestFy?.monthlyAvg ?? 0;

  const runRateGrowthPct =
    firstFy && latestFy && firstFy.monthlyAvg > 0 && fyRows.length >= 2
      ? ((latestFy.monthlyAvg - firstFy.monthlyAvg) / firstFy.monthlyAvg) * 100
      : null;

  const cagrYears = Math.max(0, fyRows.length - 1);
  const cagrPct =
    firstFy && latestFy && firstFy.annualized > 0 && cagrYears >= 1
      ? (Math.pow(latestFy.annualized / firstFy.annualized, 1 / cagrYears) - 1) *
        100
      : null;

  const latestYieldRow = [...fyRows]
    .reverse()
    .find((r) => r.annualizedYieldPct !== null);

  // Net worth growth vs passive income over the capital-tracked window
  const sortedCap = [...allCapital].sort((a, b) =>
    a.yearMonth.localeCompare(b.yearMonth)
  );
  const firstCap = sortedCap[0];
  const lastCap = sortedCap[sortedCap.length - 1];
  const trackedNwDelta =
    firstCap && lastCap && firstCap.yearMonth !== lastCap.yearMonth
      ? lastCap.totalNetWorth - firstCap.totalNetWorth
      : 0;
  const trackedPassiveDuringNw =
    firstCap && lastCap
      ? passiveMonths
          .filter(
            (m) =>
              m.yearMonth > firstCap.yearMonth &&
              m.yearMonth <= lastCap.yearMonth
          )
          .reduce((s, m) => s + m.totalPassive, 0)
      : 0;
  const passiveShareOfNwGrowthPct =
    trackedNwDelta > 0 && trackedPassiveDuringNw > 0
      ? (trackedPassiveDuringNw / trackedNwDelta) * 100
      : null;
  const trackedNwWindowLabel =
    firstCap && lastCap ? `${firstCap.label} – ${lastCap.label}` : "";

  return {
    allTimeTotal,
    allTimeMonths,
    allTimeMonthlyAvg,
    firstMonthLabel: passiveMonths[0]?.label || "",
    lastMonthLabel: passiveMonths[passiveMonths.length - 1]?.label || "",
    firstPeriodMonthlyAvg,
    latestPeriodMonthlyAvg,
    runRateGrowthPct,
    cagrPct,
    cagrYears,
    latestYieldPct: latestYieldRow?.annualizedYieldPct ?? null,
    latestYieldPeriodLabel: latestYieldRow?.label || "",
    excludedSalaryTotal,
    excludedOtherTotal,
    trackedNwDelta,
    trackedPassiveDuringNw,
    passiveShareOfNwGrowthPct,
    trackedNwWindowLabel,
    fyRows,
    cyRows,
  };
}

export type MonthlyFireLoanItem = {
  loanName: string;
  amount: number;
  kind: "emi" | "settlement";
};

export type MonthlyFireOdItem = {
  loanName: string;
  date: string;
  amount: number;
  kind: "settlement" | "interest";
  note?: string;
};

export type MonthlyFirePoint = {
  yearMonth: string; // "YYYY-MM"
  fy: string;
  label: string;
  passiveIncome: number;
  fixedExpense: number;
  vehicleLoan: number;
  odSettlements: number;
  odInterest: number;
  odTotal: number;
  totalObligations: number;
  netSurplus: number; // passiveIncome - totalObligations
  fireCoveragePct: number; // (passiveIncome / totalObligations) * 100
  fixedCoveragePct: number; // (passiveIncome / fixedExpense) * 100
  vehicleLoanItems: MonthlyFireLoanItem[];
  odSettlementItems: MonthlyFireOdItem[];
  odInterestItems: MonthlyFireOdItem[];
};

export type MonthlyFireSummary = {
  months: MonthlyFirePoint[];
  fixedMonthlyExpense: number;
  totalMonths: number;
  totalPassive: number;
  avgMonthlyPassive: number;
  totalFixed: number;
  totalVehicleLoan: number;
  totalOdSettlements: number;
  totalOdInterest: number;
  totalOdTotal: number;
  totalObligations: number;
  avgMonthlyObligations: number;
  totalNetSurplus: number;
  avgMonthlySurplus: number;
  overallCoveragePct: number;
  overallFixedCoveragePct: number;
  fireAchievedMonths: number;
  fixedCoveredMonths: number;
  bestCoverageMonth?: { label: string; pct: number; surplus: number };
  worstSurplusMonth?: { label: string; surplus: number; obligations: number };
  obligationSlices: AllocationSlice[];
  activeVehicleLoansCount: number;
  odFacilitiesCount: number;
};

function parseDateToYearMonth(
  raw: string | undefined | null
): { year: number; month: number } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const iso = trimmed.match(/^(\d{4})-(\d{2})/);
  if (iso) {
    const year = Number(iso[1]);
    const month = Number(iso[2]);
    if (year > 1900 && month >= 1 && month <= 12) {
      return { year, month };
    }
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) return null;
  return { year: d.getFullYear(), month: d.getMonth() + 1 };
}

function compareYM(
  a: { year: number; month: number },
  b: { year: number; month: number }
): number {
  if (a.year !== b.year) return a.year - b.year;
  return a.month - b.month;
}

export function buildMonthlyFireSummary(
  allIncome: FinancialMonthIncome[],
  loansData: LoansDBState | undefined,
  selectedFY: string,
  fixedMonthlyExpense = DEFAULT_FIXED_MONTHLY_EXPENSE
): MonthlyFireSummary {
  const scopedIncome = allIncome
    .filter((m) => selectedFY === "ALL" || m.fy === selectedFY)
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const vehicleLoans = loansData?.vehicleLoans ?? [];
  const overdraftLoans = loansData?.overdraftLoans ?? [];

  const months: MonthlyFirePoint[] = scopedIncome.map((m) => {
    const [yStr, mStr] = m.yearMonth.split("-");
    const targetYM = { year: Number(yStr), month: Number(mStr) };
    const targetStart = new Date(targetYM.year, targetYM.month - 1, 1);

    let vehicleLoanTotal = 0;
    const vehicleLoanItems: MonthlyFireLoanItem[] = [];

    for (const loan of vehicleLoans) {
      if (loan.settled?.settleDate) {
        const settleYM = parseDateToYearMonth(loan.settled.settleDate);
        if (settleYM) {
          const cmp = compareYM(settleYM, targetYM);
          if (cmp < 0) continue; // Already settled in an earlier month
          if (cmp === 0) {
            const amt = Number(loan.settled.settleAmount) || 0;
            if (amt > 0) {
              vehicleLoanTotal += amt;
              vehicleLoanItems.push({
                loanName: loan.name || "Vehicle Loan",
                amount: amt,
                kind: "settlement",
              });
            }
            continue;
          }
        }
      }

      const loanStart = new Date(loan.dateOfLoan);
      if (Number.isNaN(loanStart.getTime())) continue;
      // Exact month-diff formula matching Vault's ExpenseProvider
      const diffMonths = Math.floor(
        (targetStart.getTime() - loanStart.getTime()) / 2629800000
      );
      if (diffMonths >= 0 && diffMonths < loan.duration) {
        const emi = Number(loan.monthlyPayment) || 0;
        if (emi > 0) {
          vehicleLoanTotal += emi;
          vehicleLoanItems.push({
            loanName: loan.name || "Vehicle Loan",
            amount: emi,
            kind: "emi",
          });
        }
      }
    }

    let odSettlementTotal = 0;
    const odSettlementItems: MonthlyFireOdItem[] = [];
    let odInterestTotal = 0;
    const odInterestItems: MonthlyFireOdItem[] = [];

    for (const od of overdraftLoans) {
      for (const s of od.settlements || []) {
        const sYM = parseDateToYearMonth(s.date);
        if (sYM && compareYM(sYM, targetYM) === 0) {
          const amt = Number(s.amount) || 0;
          if (amt > 0) {
            odSettlementTotal += amt;
            odSettlementItems.push({
              loanName: od.name || "Overdraft",
              date: s.date,
              amount: amt,
              kind: "settlement",
              note: s.note || s.description,
            });
          }
        }
      }
      for (const intr of od.interestAccruals || []) {
        const iYM = parseDateToYearMonth(intr.date);
        if (iYM && compareYM(iYM, targetYM) === 0) {
          const amt = Number(intr.amount) || 0;
          if (amt > 0) {
            odInterestTotal += amt;
            odInterestItems.push({
              loanName: od.name || "Overdraft",
              date: intr.date,
              amount: amt,
              kind: "interest",
              note: intr.note || intr.description,
            });
          }
        }
      }
    }

    const fixedExpense = Math.max(0, fixedMonthlyExpense);
    const odTotal = odSettlementTotal + odInterestTotal;
    const totalObligations = fixedExpense + vehicleLoanTotal + odTotal;
    const passiveIncome = m.totalPassive;
    const netSurplus = passiveIncome - totalObligations;
    const fireCoveragePct =
      totalObligations > 0 ? (passiveIncome / totalObligations) * 100 : 0;
    const fixedCoveragePct =
      fixedExpense > 0 ? (passiveIncome / fixedExpense) * 100 : 0;

    return {
      yearMonth: m.yearMonth,
      fy: m.fy,
      label: m.label,
      passiveIncome,
      fixedExpense,
      vehicleLoan: vehicleLoanTotal,
      odSettlements: odSettlementTotal,
      odInterest: odInterestTotal,
      odTotal,
      totalObligations,
      netSurplus,
      fireCoveragePct,
      fixedCoveragePct,
      vehicleLoanItems,
      odSettlementItems,
      odInterestItems,
    };
  });

  const totalMonths = months.length;
  const totalPassive = months.reduce((s, m) => s + m.passiveIncome, 0);
  const totalFixed = months.reduce((s, m) => s + m.fixedExpense, 0);
  const totalVehicleLoan = months.reduce((s, m) => s + m.vehicleLoan, 0);
  const totalOdSettlements = months.reduce((s, m) => s + m.odSettlements, 0);
  const totalOdInterest = months.reduce((s, m) => s + m.odInterest, 0);
  const totalOdTotal = totalOdSettlements + totalOdInterest;
  const totalObligations = totalFixed + totalVehicleLoan + totalOdTotal;
  const totalNetSurplus = totalPassive - totalObligations;

  const avgMonthlyPassive = totalMonths > 0 ? totalPassive / totalMonths : 0;
  const avgMonthlyObligations =
    totalMonths > 0 ? totalObligations / totalMonths : 0;
  const avgMonthlySurplus = totalMonths > 0 ? totalNetSurplus / totalMonths : 0;

  const overallCoveragePct =
    totalObligations > 0 ? (totalPassive / totalObligations) * 100 : 0;
  const overallFixedCoveragePct =
    totalFixed > 0 ? (totalPassive / totalFixed) * 100 : 0;

  const fireAchievedMonths = months.filter(
    (m) => m.totalObligations > 0 && m.passiveIncome >= m.totalObligations
  ).length;
  const fixedCoveredMonths = months.filter(
    (m) => m.fixedExpense > 0 && m.passiveIncome >= m.fixedExpense
  ).length;

  const bestCovRow =
    months.length > 0
      ? months.reduce((best, cur) =>
          cur.fireCoveragePct > best.fireCoveragePct ? cur : best
        )
      : undefined;

  const worstSurplusRow =
    months.length > 0
      ? months.reduce((worst, cur) =>
          cur.netSurplus < worst.netSurplus ? cur : worst
        )
      : undefined;

  const rawSlices: Array<{
    key: string;
    name: string;
    value: number;
    color: string;
  }> = [
    {
      key: "fixed",
      name: "Fixed Living Expense",
      value: totalFixed,
      color: "#64748B",
    },
    {
      key: "vehicleLoan",
      name: "Vehicle Loan",
      value: totalVehicleLoan,
      color: "#F59F00",
    },
    {
      key: "odSettlements",
      name: "OD Settlements",
      value: totalOdSettlements,
      color: "#7950F2",
    },
    {
      key: "odInterest",
      name: "OD Interest",
      value: totalOdInterest,
      color: "#E64980",
    },
  ];

  const obligationSlices: AllocationSlice[] = rawSlices
    .filter((s) => s.value > 0)
    .map((s) => ({
      ...s,
      pct: totalObligations > 0 ? (s.value / totalObligations) * 100 : 0,
    }));

  const activeVehicleLoansCount = vehicleLoans.filter((l) => !l.settled).length;

  return {
    months,
    fixedMonthlyExpense,
    totalMonths,
    totalPassive,
    avgMonthlyPassive,
    totalFixed,
    totalVehicleLoan,
    totalOdSettlements,
    totalOdInterest,
    totalOdTotal,
    totalObligations,
    avgMonthlyObligations,
    totalNetSurplus,
    avgMonthlySurplus,
    overallCoveragePct,
    overallFixedCoveragePct,
    fireAchievedMonths,
    fixedCoveredMonths,
    bestCoverageMonth: bestCovRow
      ? {
          label: bestCovRow.label,
          pct: bestCovRow.fireCoveragePct,
          surplus: bestCovRow.netSurplus,
        }
      : undefined,
    worstSurplusMonth: worstSurplusRow
      ? {
          label: worstSurplusRow.label,
          surplus: worstSurplusRow.netSurplus,
          obligations: worstSurplusRow.totalObligations,
        }
      : undefined,
    obligationSlices,
    activeVehicleLoansCount,
    odFacilitiesCount: overdraftLoans.length,
  };
}
