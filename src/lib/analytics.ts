import type {
  StocksDBState,
  StockSnapshot,
  StockRealizedGain,
  StockDividendGain,
} from "./types";

const MONTH_NAME_TO_NUM: Record<string, string> = {
  Jan: "01",
  Feb: "02",
  Mar: "03",
  Apr: "04",
  May: "05",
  Jun: "06",
  Jul: "07",
  Aug: "08",
  Sep: "09",
  Oct: "10",
  Nov: "11",
  Dec: "12",
};

const MONTH_NUM_TO_NAME: Record<string, string> = {
  "01": "Jan",
  "02": "Feb",
  "03": "Mar",
  "04": "Apr",
  "05": "May",
  "06": "Jun",
  "07": "Jul",
  "08": "Aug",
  "09": "Sep",
  "10": "Oct",
  "11": "Nov",
  "12": "Dec",
};

export function fyMonthToYearMonth(fy: string, month: string): string {
  const [startStr, endStr] = fy.split("/");
  const startYear = parseInt(startStr, 10);
  const endYear = parseInt(endStr, 10);
  const mNum = MONTH_NAME_TO_NUM[month] || "01";
  const isNextYear = ["Jan", "Feb", "Mar"].includes(month);
  const year = isNextYear ? endYear : startYear;
  return `${year}-${mNum}`;
}

export function yearMonthToFY(ym: string): string {
  const [yStr, mNum] = ym.split("-");
  const y = parseInt(yStr, 10);
  const m = parseInt(mNum, 10);
  if (m >= 1 && m <= 3) return `${y - 1}/${y}`;
  return `${y}/${y + 1}`;
}

export function yearMonthLabel(ym: string): string {
  const [y, mNum] = ym.split("-");
  const name = MONTH_NUM_TO_NAME[mNum] || mNum;
  return `${name} '${y.slice(2)}`;
}

export function normalizePeriodToYM(period: string): string | null {
  if (!period || period === "Before") return null;
  const cleaned = period.replace("/", "-").trim();
  if (/^\d{4}-\d{2}$/.test(cleaned)) return cleaned;
  return null;
}

export type MonthlyOverviewRow = {
  yearMonth: string; // "YYYY-MM"
  label: string; // "Nov '26"
  monthShort: string; // "Nov"
  financialYear: string; // "2026/2027"
  portfolioValue: number;
  investedCost: number;
  unrealizedGain: number;
  unrealizedGainPct: number;
  organicGrowth: number;
  organicGrowthPct: number;
  cumulativeGrowth: number;
  netCapitalFlow: number;
  totalAdded: number;
  totalSold: number;
  realizedGain: number;
  realizedGainPct: number;
  dividends: number;
  netCashReturn: number;
  hasValuation: boolean;
};

export type ComputedRealizedTrade = StockRealizedGain & {
  proratedBuyCost: number;
  absoluteGain: number;
  returnPct: number;
  annualPct: number;
  daysHeld: number;
  sellYearMonth: string;
  sellFY: string;
};

export type ComputedDividendStock = {
  stock: string;
  payoutCount: number;
  totalDividend: number;
  investedBase: number;
  grossYieldPct: number;
  netYieldPct: number; // after 15% withholding tax
  annualYieldPct: number;
  latestDate: string;
  sharePct: number;
};

export type PortfolioOverviewData = {
  availableFYs: string[];
  selectedFY: string;
  asOfLabel: string;
  kpis: {
    portfolioValue: number;
    investedCost: number;
    unrealizedGain: number;
    unrealizedGainPct: number;
    totalOrganicGrowth: number;
    totalOrganicGrowthPct: number;
    avgMonthlyGrowth: number;
    positiveMonths: number;
    totalGrowthMonths: number;
    bestGrowthMonth: { label: string; value: number; pct: number } | null;
    totalRealizedGain: number;
    avgRealizedReturnPct: number;
    avgRealizedAnnualPct: number;
    closedTradesCount: number;
    totalDividends: number;
    grossDividendYieldPct: number;
    netDividendYieldPct: number;
    dividendPayoutCount: number;
    netCashReturn: number;
    realizedSharePct: number;
    dividendSharePct: number;
  };
  monthlyRows: MonthlyOverviewRow[];
  dividendStocks: ComputedDividendStock[];
  realizedTrades: ComputedRealizedTrade[];
};

export function getAvailableFYs(data: StocksDBState): string[] {
  const fySet = new Set<string>();

  data.snapshots.forEach((s) => {
    if (s.financialYear) fySet.add(s.financialYear);
  });
  data.dividends.forEach((d) => {
    if (d.financialYear) fySet.add(d.financialYear);
  });
  (data.monthlyMetrics || []).forEach((m) => {
    const ym = normalizePeriodToYM(m.period);
    if (ym) fySet.add(yearMonthToFY(ym));
  });
  (data.realizedGains || []).forEach((g) => {
    if (g.sellDate) fySet.add(yearMonthToFY(g.sellDate.slice(0, 7)));
  });
  (data.dividendGains || []).forEach((g) => {
    if (g.dividendReceivedDate)
      fySet.add(yearMonthToFY(g.dividendReceivedDate.slice(0, 7)));
  });

  return Array.from(fySet).sort((a, b) => b.localeCompare(a));
}

export function buildPortfolioOverview(
  data: StocksDBState,
  selectedFY: string // "ALL" or e.g. "2026/2027"
): PortfolioOverviewData {
  const availableFYs = getAvailableFYs(data);

  // 1. Chronological snapshots & daily points
  const sortedSnapshots = [...data.snapshots]
    .map((s) => ({
      ...s,
      yearMonth: fyMonthToYearMonth(s.financialYear, s.month),
    }))
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const sortedDaily = [...(data.dailyPoints || [])].sort((a, b) =>
    a.date.localeCompare(b.date)
  );
  const capitalTxs = data.capitalTransactions || [];
  const monthlyMetrics = data.monthlyMetrics || [];

  // 2. Map realized trades with exact prorated cost & annualized return
  const allRealizedTrades: ComputedRealizedTrade[] = (
    data.realizedGains || []
  ).map((g) => {
    const buyPricePerShare = g.buyQuantity > 0 ? g.buyAmount / g.buyQuantity : 0;
    const proratedBuyCost = buyPricePerShare * g.sellQuantity;
    const absoluteGain = g.sellAmount - proratedBuyCost;
    const returnPct =
      proratedBuyCost > 0 ? (absoluteGain / proratedBuyCost) * 100 : 0;

    const bTime = new Date(g.buyDate).getTime();
    const sTime = new Date(g.sellDate).getTime();
    const daysHeld = Math.max(1, (sTime - bTime) / (1000 * 60 * 60 * 24));
    const yearsHeld = daysHeld / 365.25;
    const annualPct = yearsHeld > 0 ? returnPct / yearsHeld : 0;

    const sellYearMonth = g.sellDate.slice(0, 7);
    const sellFY = yearMonthToFY(sellYearMonth);

    return {
      ...g,
      proratedBuyCost,
      absoluteGain,
      returnPct,
      annualPct,
      daysHeld,
      sellYearMonth,
      sellFY,
    };
  });

  const scopedRealizedTrades = allRealizedTrades
    .filter((t) => selectedFY === "ALL" || t.sellFY === selectedFY)
    .sort((a, b) => b.sellDate.localeCompare(a.sellDate));

  // 3. Gather all unique year-months across all datasets
  const ymSet = new Set<string>();
  sortedSnapshots.forEach((s) => ymSet.add(s.yearMonth));
  sortedDaily.forEach((p) => ymSet.add(p.date.slice(0, 7)));
  capitalTxs.forEach((tx) => ymSet.add(tx.date.slice(0, 7)));
  data.dividends.forEach((d) =>
    ymSet.add(fyMonthToYearMonth(d.financialYear, d.month))
  );
  monthlyMetrics.forEach((m) => {
    const ym = normalizePeriodToYM(m.period);
    if (ym) ymSet.add(ym);
  });
  allRealizedTrades.forEach((t) => ymSet.add(t.sellYearMonth));

  const allYMs = Array.from(ymSet).sort();

  // Build maps for fast lookup
  const snapByYM = new Map<string, StockSnapshot & { yearMonth: string }>();
  sortedSnapshots.forEach((s) => snapByYM.set(s.yearMonth, s));

  const metricByYM = new Map<string, (typeof monthlyMetrics)[number]>();
  monthlyMetrics.forEach((m) => {
    const ym = normalizePeriodToYM(m.period);
    if (ym) metricByYM.set(ym, m);
  });

  const dividendsByYM = new Map<string, number>();
  data.dividends.forEach((d) => {
    const ym = fyMonthToYearMonth(d.financialYear, d.month);
    dividendsByYM.set(ym, (dividendsByYM.get(ym) || 0) + d.amount);
  });

  const realizedByYM = new Map<string, number>();
  allRealizedTrades.forEach((t) => {
    realizedByYM.set(
      t.sellYearMonth,
      (realizedByYM.get(t.sellYearMonth) || 0) + t.absoluteGain
    );
  });

  // 4. Compute full chronological monthly series first (so prior-month values work across FY boundaries)
  let prevEndMV = 0;
  let runningCumulativeGrowth = 0;

  const fullMonthlyRows: MonthlyOverviewRow[] = allYMs.map((ym) => {
    const fy = yearMonthToFY(ym);
    const snap = snapByYM.get(ym);
    const metric = metricByYM.get(ym);
    const dailyInMonth = sortedDaily.filter((p) => p.date.startsWith(ym));

    // End-of-month market value (prefer dailyPoints -> snapshot -> monthlyMetrics)
    let portfolioValue = 0;
    let hasValuation = false;
    if (dailyInMonth.length > 0) {
      portfolioValue = dailyInMonth[dailyInMonth.length - 1].portfolio_value;
      hasValuation = true;
    } else if (snap && snap.portfolioValue > 0) {
      portfolioValue = snap.portfolioValue;
      hasValuation = true;
    } else if (metric?.totalValue != null && metric.totalValue > 0) {
      portfolioValue = metric.totalValue;
      hasValuation = true;
    }

    const investedCost =
      snap?.totalCost ?? metric?.invested ?? 0;

    const unrealizedGain = hasValuation ? portfolioValue - investedCost : 0;
    const unrealizedGainPct =
      hasValuation && investedCost > 0
        ? (unrealizedGain / investedCost) * 100
        : 0;

    // Capital flows in this month
    const txsInMonth = capitalTxs.filter((tx) => tx.date.startsWith(ym));
    const totalAdded = txsInMonth
      .filter((tx) => tx.type === "BUY")
      .reduce((s, tx) => s + tx.amount, 0);
    const totalSold = txsInMonth
      .filter((tx) => tx.type === "SELL")
      .reduce((s, tx) => s + tx.amount, 0);
    const netCapitalFlow = totalAdded - totalSold;

    // Organic monthly growth: (End MV - Start MV) - Net Capital Flow
    let startMV = prevEndMV;
    if (startMV <= 0) {
      if (dailyInMonth.length > 0) {
        startMV = dailyInMonth[0].portfolio_value;
      } else if (investedCost > 0) {
        startMV = investedCost;
      }
    }

    let organicGrowth = 0;
    let organicGrowthPct = 0;
    if (hasValuation && startMV > 0) {
      // If we have capital transactions OR a prior month MV, compute true organic growth.
      // When no capitalTransactions were logged for older months, fall back to delta of unrealized gain (MoM market gain).
      if (prevEndMV > 0 && txsInMonth.length > 0) {
        organicGrowth = portfolioValue - startMV - netCapitalFlow;
      } else if (prevEndMV > 0) {
        // Estimate net flow from change in invested cost when explicit capitalTransactions are absent
        const prevSnap = sortedSnapshots
          .filter((s) => s.yearMonth < ym)
          .slice(-1)[0];
        const prevCost = prevSnap?.totalCost ?? 0;
        const impliedFlow =
          investedCost > 0 && prevCost > 0 ? investedCost - prevCost : 0;
        organicGrowth = portfolioValue - startMV - impliedFlow;
      } else {
        organicGrowth = portfolioValue - investedCost;
      }
      organicGrowthPct = (organicGrowth / startMV) * 100;
    }

    if (hasValuation) {
      prevEndMV = portfolioValue;
    }

    // Realized gain for this month (prefer monthlyMetrics realizedGain + payOut if recorded, else realizedGains ledger)
    const ledgerRealized = realizedByYM.get(ym) || 0;
    const metricRealized =
      metric?.realizedGain != null || metric?.payOut != null
        ? (metric.realizedGain ?? 0) + (metric.payOut ?? 0)
        : null;
    const realizedGain =
      metricRealized !== null && metricRealized !== 0
        ? metricRealized
        : ledgerRealized;
    const realizedGainPct =
      investedCost > 0 ? (realizedGain / investedCost) * 100 : 0;

    // Dividends for this month (prefer dividends ledger, fallback to monthlyMetrics)
    const ledgerDiv = dividendsByYM.get(ym) || 0;
    const metricDiv = metric?.dividend ?? 0;
    const dividends = ledgerDiv > 0 ? ledgerDiv : metricDiv;

    const netCashReturn = realizedGain + dividends;
    const [, mNum] = ym.split("-");

    return {
      yearMonth: ym,
      label: yearMonthLabel(ym),
      monthShort: MONTH_NUM_TO_NAME[mNum] || mNum,
      financialYear: fy,
      portfolioValue,
      investedCost,
      unrealizedGain,
      unrealizedGainPct,
      organicGrowth,
      organicGrowthPct,
      cumulativeGrowth: 0, // filled after FY filter
      netCapitalFlow,
      totalAdded,
      totalSold,
      realizedGain,
      realizedGainPct,
      dividends,
      netCashReturn,
      hasValuation,
    };
  });

  // 5. Filter to selectedFY and recompute cumulative growth within scope
  runningCumulativeGrowth = 0;
  const monthlyRows = fullMonthlyRows
    .filter((r) => selectedFY === "ALL" || r.financialYear === selectedFY)
    .map((r) => {
      if (r.hasValuation) {
        runningCumulativeGrowth += r.organicGrowth;
      }
      return {
        ...r,
        cumulativeGrowth: runningCumulativeGrowth,
      };
    });

  // 6. Dividend Yield by Stock (prefer dividendGains ledger; fallback to dividends + latest snapshot cost)
  const scopedDivGains: StockDividendGain[] = (data.dividendGains || []).filter(
    (g) =>
      selectedFY === "ALL" ||
      yearMonthToFY(g.dividendReceivedDate.slice(0, 7)) === selectedFY
  );

  const scopedDividends = data.dividends.filter(
    (d) => selectedFY === "ALL" || d.financialYear === selectedFY
  );

  const latestSnapInScope = sortedSnapshots
    .filter((s) => selectedFY === "ALL" || s.financialYear === selectedFY)
    .slice(-1)[0];

  const holdingCostMap = new Map<string, number>();
  (latestSnapInScope?.holdings || []).forEach((h) => {
    const short = h.security.split(".")[0].toUpperCase();
    holdingCostMap.set(short, (holdingCostMap.get(short) || 0) + h.totalCost);
    holdingCostMap.set(h.security.toUpperCase(), h.totalCost);
  });

  let dividendStocks: ComputedDividendStock[] = [];

  if (scopedDivGains.length > 0) {
    const groups = new Map<string, StockDividendGain[]>();
    scopedDivGains.forEach((g) => {
      const key = g.stock.toUpperCase();
      const arr = groups.get(key) || [];
      arr.push(g);
      groups.set(key, arr);
    });

    const grandTotalDiv = scopedDivGains.reduce(
      (s, g) => s + g.dividendAmount,
      0
    );

    dividendStocks = Array.from(groups.entries())
      .map(([stock, list]) => {
        list.sort((a, b) =>
          b.dividendReceivedDate.localeCompare(a.dividendReceivedDate)
        );
        const totalDividend = list.reduce((s, g) => s + g.dividendAmount, 0);
        const investedBase = Math.max(...list.map((g) => g.totalAmount));
        const grossYieldPct =
          investedBase > 0 ? (totalDividend / investedBase) * 100 : 0;
        const netYieldPct = grossYieldPct * 0.85; // 15% WHT

        const yearMax = new Map<number, number>();
        list.forEach((g) => {
          const y = new Date(g.dividendReceivedDate).getFullYear();
          yearMax.set(y, Math.max(yearMax.get(y) || 0, g.totalAmount));
        });
        const dollarYears = Array.from(yearMax.values()).reduce(
          (s, v) => s + v,
          0
        );
        const annualYieldPct =
          dollarYears > 0 ? (totalDividend / dollarYears) * 100 : 0;

        return {
          stock,
          payoutCount: list.length,
          totalDividend,
          investedBase,
          grossYieldPct,
          netYieldPct,
          annualYieldPct,
          latestDate: list[0].dividendReceivedDate,
          sharePct: grandTotalDiv > 0 ? (totalDividend / grandTotalDiv) * 100 : 0,
        };
      })
      .sort((a, b) => b.totalDividend - a.totalDividend);
  } else if (scopedDividends.length > 0) {
    const groups = new Map<string, { total: number; count: number; latestYM: string }>();
    scopedDividends.forEach((d) => {
      const key = d.security.split(".")[0].toUpperCase();
      const ym = fyMonthToYearMonth(d.financialYear, d.month);
      const cur = groups.get(key) || { total: 0, count: 0, latestYM: ym };
      cur.total += d.amount;
      cur.count += 1;
      if (ym > cur.latestYM) cur.latestYM = ym;
      groups.set(key, cur);
    });

    const grandTotalDiv = scopedDividends.reduce((s, d) => s + d.amount, 0);
    dividendStocks = Array.from(groups.entries())
      .map(([stock, info]) => {
        const investedBase = holdingCostMap.get(stock) || 0;
        const grossYieldPct =
          investedBase > 0 ? (info.total / investedBase) * 100 : 0;
        return {
          stock,
          payoutCount: info.count,
          totalDividend: info.total,
          investedBase,
          grossYieldPct,
          netYieldPct: grossYieldPct * 0.85,
          annualYieldPct: grossYieldPct,
          latestDate: `${info.latestYM}-01`,
          sharePct: grandTotalDiv > 0 ? (info.total / grandTotalDiv) * 100 : 0,
        };
      })
      .sort((a, b) => b.totalDividend - a.totalDividend);
  }

  // 7. Hero KPI Aggregates
  const valuedRows = monthlyRows.filter((r) => r.hasValuation);
  const latestRow = valuedRows.slice(-1)[0] || monthlyRows.slice(-1)[0];

  const portfolioValue = latestRow?.portfolioValue ?? 0;
  const investedCost = latestRow?.investedCost ?? 0;
  const unrealizedGain = latestRow?.unrealizedGain ?? 0;
  const unrealizedGainPct = latestRow?.unrealizedGainPct ?? 0;

  const totalOrganicGrowth = valuedRows.reduce(
    (s, r) => s + r.organicGrowth,
    0
  );
  const initialBase =
    valuedRows[0]?.investedCost || valuedRows[0]?.portfolioValue || 1;
  const totalOrganicGrowthPct =
    valuedRows.length > 0 && initialBase > 0
      ? (totalOrganicGrowth / initialBase) * 100
      : 0;
  const avgMonthlyGrowth =
    valuedRows.length > 0 ? totalOrganicGrowth / valuedRows.length : 0;
  const positiveMonths = valuedRows.filter((r) => r.organicGrowth >= 0).length;

  let bestGrowthMonth: { label: string; value: number; pct: number } | null =
    null;
  valuedRows.forEach((r) => {
    if (!bestGrowthMonth || r.organicGrowth > bestGrowthMonth.value) {
      bestGrowthMonth = {
        label: r.label,
        value: r.organicGrowth,
        pct: r.organicGrowthPct,
      };
    }
  });

  // Realized gains KPI
  let totalRealizedGain = 0;
  let totalProratedCost = 0;
  let totalDollarYears = 0;
  scopedRealizedTrades.forEach((t) => {
    totalRealizedGain += t.absoluteGain;
    totalProratedCost += t.proratedBuyCost;
    totalDollarYears += t.proratedBuyCost * (t.daysHeld / 365.25);
  });
  // If realizedGains ledger is empty for this scope, fall back to monthlyRows sum
  if (scopedRealizedTrades.length === 0) {
    totalRealizedGain = monthlyRows.reduce((s, r) => s + r.realizedGain, 0);
  }
  const avgRealizedReturnPct =
    totalProratedCost > 0
      ? (totalRealizedGain / totalProratedCost) * 100
      : investedCost > 0
        ? (totalRealizedGain / investedCost) * 100
        : 0;
  const avgRealizedAnnualPct =
    totalDollarYears > 0
      ? (totalRealizedGain / totalDollarYears) * 100
      : avgRealizedReturnPct;

  // Dividends KPI
  const totalDividendsFromMonthly = monthlyRows.reduce(
    (s, r) => s + r.dividends,
    0
  );
  const totalDividendsFromStocks = dividendStocks.reduce(
    (s, d) => s + d.totalDividend,
    0
  );
  const totalDividends =
    totalDividendsFromMonthly > 0
      ? totalDividendsFromMonthly
      : totalDividendsFromStocks;
  const dividendPayoutCount =
    scopedDivGains.length > 0
      ? scopedDivGains.length
      : scopedDividends.length;

  const dividendCostBase =
    dividendStocks.reduce((s, d) => s + d.investedBase, 0) || investedCost;
  const grossDividendYieldPct =
    dividendCostBase > 0 ? (totalDividends / dividendCostBase) * 100 : 0;
  const netDividendYieldPct = grossDividendYieldPct * 0.85;

  const netCashReturn = totalRealizedGain + totalDividends;
  const absCashSum = Math.abs(totalRealizedGain) + Math.abs(totalDividends);
  const realizedSharePct =
    absCashSum > 0 ? (Math.abs(totalRealizedGain) / absCashSum) * 100 : 50;
  const dividendSharePct =
    absCashSum > 0 ? (Math.abs(totalDividends) / absCashSum) * 100 : 50;

  return {
    availableFYs,
    selectedFY,
    asOfLabel: latestRow ? latestRow.label : "No Data",
    kpis: {
      portfolioValue,
      investedCost,
      unrealizedGain,
      unrealizedGainPct,
      totalOrganicGrowth,
      totalOrganicGrowthPct,
      avgMonthlyGrowth,
      positiveMonths,
      totalGrowthMonths: valuedRows.length,
      bestGrowthMonth,
      totalRealizedGain,
      avgRealizedReturnPct,
      avgRealizedAnnualPct,
      closedTradesCount: scopedRealizedTrades.length,
      totalDividends,
      grossDividendYieldPct,
      netDividendYieldPct,
      dividendPayoutCount,
      netCashReturn,
      realizedSharePct,
      dividendSharePct,
    },
    monthlyRows,
    dividendStocks,
    realizedTrades: scopedRealizedTrades,
  };
}
