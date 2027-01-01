import type {
  StocksDBState,
  StockSnapshot,
  StockRealizedGain,
  StockDividendGain,
} from "./types";
import type { MonthlySheetFlow } from "./sheets";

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

/**
 * Normalizes CSE tickers so "CTC" and "CTC.N0000" merge into "CTC",
 * while keeping distinct share classes like ".X0000" separate.
 */
function normalizeDividendTicker(raw: string): string {
  return raw.trim().toUpperCase().replace(/\.N\d+$/i, "");
}

export type MonthlyOverviewRow = {
  yearMonth: string; // "YYYY-MM"
  label: string; // "Nov '26"
  monthShort: string; // "Nov"
  financialYear: string; // "2026/2027"
  portfolioValue: number; // Market value (matches Vault snap.portfolioValue)
  cashAvailable: number;
  investedCost: number;
  unrealizedGain: number; // (portfolioValue + cashAvailable) - investedCost (exact Vault formula)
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

type CashFlowPoint = {
  date: Date;
  amount: number; // negative = outflow (investment), positive = inflow (withdrawal/dividend/ending value)
};

function ymStartDate(ym: string): Date {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1));
}

function ymMidDate(ym: string): Date {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 15));
}

function ymEndDate(ym: string): Date {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0));
}

/**
 * Computes annualized XIRR (%) from dated cash flows using Newton-Raphson
 * with a bracketed bisection fallback. Returns null if no valid rate exists.
 */
export function computeXirr(cashFlows: CashFlowPoint[]): number | null {
  const valid = cashFlows
    .filter((cf) => Number.isFinite(cf.amount) && Math.abs(cf.amount) > 1e-6)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  if (valid.length < 2) return null;

  const hasPos = valid.some((cf) => cf.amount > 0);
  const hasNeg = valid.some((cf) => cf.amount < 0);
  if (!hasPos || !hasNeg) return null;

  const t0 = valid[0].date.getTime();
  const msPerDay = 1000 * 60 * 60 * 24;
  const totalDays = (valid[valid.length - 1].date.getTime() - t0) / msPerDay;
  if (totalDays < 15) return null;

  const years = valid.map((cf) => (cf.date.getTime() - t0) / (msPerDay * 365));
  const amounts = valid.map((cf) => cf.amount);
  const scale = Math.max(...amounts.map((a) => Math.abs(a)), 1);

  const npv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return Number.NaN;
    let sum = 0;
    for (let i = 0; i < amounts.length; i++) {
      sum += amounts[i] / Math.pow(base, years[i]);
    }
    return sum;
  };

  const dNpv = (rate: number): number => {
    const base = 1 + rate;
    if (base <= 0) return Number.NaN;
    let sum = 0;
    for (let i = 0; i < amounts.length; i++) {
      if (years[i] === 0) continue;
      sum -= (years[i] * amounts[i]) / Math.pow(base, years[i] + 1);
    }
    return sum;
  };

  const isConverged = (rate: number): boolean => {
    if (!Number.isFinite(rate) || rate <= -0.99 || rate > 10) return false;
    const val = npv(rate);
    return Number.isFinite(val) && Math.abs(val) / scale < 1e-6;
  };

  for (const guess of [0.1, 0.0, -0.2, 0.5]) {
    let r = guess;
    for (let iter = 0; iter < 60; iter++) {
      const f = npv(r);
      const df = dNpv(r);
      if (!Number.isFinite(f) || !Number.isFinite(df) || Math.abs(df) < 1e-12) {
        break;
      }
      const next = r - f / df;
      if (!Number.isFinite(next) || next <= -0.9999 || next > 50) {
        break;
      }
      if (Math.abs(next - r) < 1e-8 && isConverged(next)) {
        return next * 100;
      }
      r = next;
    }
    if (isConverged(r)) {
      return r * 100;
    }
  }

  // Bisection fallback across [-95%, +1000%]
  const grid = [
    -0.95, -0.8, -0.6, -0.4, -0.2, -0.1, 0.0, 0.1, 0.25, 0.5, 1.0, 2.0, 5.0,
    10.0,
  ];
  for (let i = 0; i < grid.length - 1; i++) {
    let lo = grid[i];
    let hi = grid[i + 1];
    let fLo = npv(lo);
    const fHi = npv(hi);
    if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) continue;
    if (fLo === 0) return lo * 100;
    if (fLo * fHi > 0) continue;

    for (let step = 0; step < 80; step++) {
      const mid = (lo + hi) / 2;
      const fMid = npv(mid);
      if (!Number.isFinite(fMid)) break;
      if (Math.abs(fMid) / scale < 1e-7 || hi - lo < 1e-8) {
        return mid * 100;
      }
      if (fLo * fMid <= 0) {
        hi = mid;
      } else {
        lo = mid;
        fLo = fMid;
      }
    }
    return ((lo + hi) / 2) * 100;
  }

  return null;
}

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
    cashAvailable: number;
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
    xirrPct: number | null;
    twrrCumulativePct: number | null;
    twrrAnnualizedPct: number | null;
    returnPeriodMonths: number;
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
  selectedFY: string, // "ALL" or e.g. "2026/2027"
  sheetFlows: Record<string, MonthlySheetFlow> = {}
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

  // 2. Map realized trades with exact prorated cost & annualized return (matches RealizedGainsDashboard.tsx)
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

  // Fast lookup maps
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
  const realizedSellProceedsByYM = new Map<string, number>();
  allRealizedTrades.forEach((t) => {
    realizedByYM.set(
      t.sellYearMonth,
      (realizedByYM.get(t.sellYearMonth) || 0) + t.absoluteGain
    );
    realizedSellProceedsByYM.set(
      t.sellYearMonth,
      (realizedSellProceedsByYM.get(t.sellYearMonth) || 0) + t.sellAmount
    );
  });

  // Use realizedGains ledger consistently across KPIs, charts, and monthly breakdown
  // when trades exist; only fall back to monthlyMetrics.realizedGain if no ledger trades exist at all.
  const hasRealizedLedger = allRealizedTrades.length > 0;

  // 4. Compute full chronological monthly series (prior-month continuity across FY boundaries)
  //    Also maintain a chronological running brokerCash ledger so surplus SELL proceeds &
  //    net dividends (after 15% WHT) carry forward across months instead of being forgotten.
  const DIVIDEND_WHT_MULTIPLIER = 0.85; // 15% Sri Lanka dividend WHT
  let prevEndTotalVal = 0;
  let prevInvestedCost = 0;
  let runningBrokerCash = 0;
  let prevEffectiveTotalVal = 0;

  type InternalMonthlyRow = MonthlyOverviewRow & {
    _startVal: number;
    _effectiveFlow: number;
    _hasExplicitFlow: boolean;
    _hadPriorValuation: boolean;
    _moneyOut: number;
    _openingEffectiveTotal: number;
    _closingEffectiveTotal: number;
    _externalDeposit: number;
    _externalWithdrawal: number;
  };

  const fullMonthlyRows: InternalMonthlyRow[] = allYMs.map((ym) => {
    const fy = yearMonthToFY(ym);
    const snap = snapByYM.get(ym);
    const metric = metricByYM.get(ym);
    const dailyInMonth = sortedDaily.filter((p) => p.date.startsWith(ym));

    // Authoritative Month-End Portfolio Value:
    // Prefer Month-End Snapshot (matches Vault StocksDashboard) -> dailyPoints -> monthlyMetrics
    let portfolioValue = 0;
    let cashAvailable = 0;
    let hasValuation = false;
    if (snap && snap.portfolioValue > 0) {
      portfolioValue = snap.portfolioValue;
      cashAvailable = snap.cashAvailable || 0;
      hasValuation = true;
    } else if (dailyInMonth.length > 0) {
      portfolioValue = dailyInMonth[dailyInMonth.length - 1].portfolio_value;
      hasValuation = true;
    } else if (metric?.totalValue != null && metric.totalValue > 0) {
      portfolioValue = metric.totalValue;
      hasValuation = true;
    }

    const investedCost = snap?.totalCost ?? metric?.invested ?? 0;

    // Exact Vault StocksDashboard formula: (portfolioValue + cashAvailable) - totalCost
    const totalAccountValue = portfolioValue + cashAvailable;
    const unrealizedGain = hasValuation ? totalAccountValue - investedCost : 0;
    const unrealizedGainPct =
      hasValuation && investedCost > 0
        ? (unrealizedGain / investedCost) * 100
        : 0;

    // Capital flows in this month:
    // Prefer authoritative Google Sheets "Transactions" tab when available for this month,
    // otherwise fall back to Vault's capitalTransactions.
    const sheetFlow = sheetFlows[ym];
    const txsInMonth = capitalTxs.filter((tx) => tx.date.startsWith(ym));
    const hasExplicitFlow = sheetFlow !== undefined || txsInMonth.length > 0;

    const totalAdded = sheetFlow
      ? sheetFlow.totalAdded
      : txsInMonth
          .filter((tx) => tx.type === "BUY")
          .reduce((s, tx) => s + tx.amount, 0);
    const totalSold = sheetFlow
      ? sheetFlow.totalSold
      : txsInMonth
          .filter((tx) => tx.type === "SELL")
          .reduce((s, tx) => s + tx.amount, 0);
    const netCapitalFlow = totalAdded - totalSold;

    // Organic monthly growth: (End Value - Start Value) - Net Capital Flow
    const hadPriorValuation = prevEndTotalVal > 0;
    const startVal = hadPriorValuation
      ? prevEndTotalVal
      : dailyInMonth.length > 0
        ? dailyInMonth[0].portfolio_value
        : investedCost;

    let organicGrowth = 0;
    let organicGrowthPct = 0;
    let effectiveFlow = 0;
    if (hasValuation && startVal > 0) {
      if (hadPriorValuation && hasExplicitFlow) {
        effectiveFlow = netCapitalFlow;
        organicGrowth = totalAccountValue - startVal - effectiveFlow;
      } else if (hadPriorValuation) {
        const impliedFlow =
          investedCost > 0 && prevInvestedCost > 0
            ? investedCost - prevInvestedCost
            : 0;
        effectiveFlow = impliedFlow;
        organicGrowth = totalAccountValue - startVal - effectiveFlow;
      } else {
        effectiveFlow = 0;
        organicGrowth = unrealizedGain;
      }
      organicGrowthPct = (organicGrowth / startVal) * 100;
    }

    if (hasValuation) {
      prevEndTotalVal = totalAccountValue;
      if (investedCost > 0) prevInvestedCost = investedCost;
    }

    // Realized gain for this month (single consistent source with KPI card & Cash Return Mix)
    const realizedGain = hasRealizedLedger
      ? realizedByYM.get(ym) || 0
      : metric?.realizedGain ?? 0;
    const realizedGainPct =
      investedCost > 0 ? (realizedGain / investedCost) * 100 : 0;

    // Dividends for this month (prefer authoritative dividends ledger, fallback to monthlyMetrics)
    const ledgerDiv = dividendsByYM.get(ym) || 0;
    const metricDiv = metric?.dividend ?? 0;
    const dividends = ledgerDiv > 0 ? ledgerDiv : metricDiv;

    // Reconstruct running brokerCash & external bank transfers chronologically:
    //  - Reconcile SELL proceeds across Google Sheet & Vault realizedGains so exits
    //    logged in Vault (e.g. closed trades missing from the Sheet) still credit brokerCash.
    //  - Carry surplus cash forward across months so cross-month reinvestments never
    //    create phantom external bank deposits.
    const moneyOut = snap?.moneyOut || 0;
    const netDividends = dividends * DIVIDEND_WHT_MULTIPLIER;
    const vaultRealizedSold = realizedSellProceedsByYM.get(ym) || 0;
    const openingEffectiveTotal = hadPriorValuation
      ? prevEffectiveTotalVal
      : startVal;

    let externalDeposit = 0;
    let externalWithdrawal = 0;

    if (hasValuation) {
      if (hadPriorValuation) {
        const buyCost = hasExplicitFlow
          ? totalAdded
          : Math.max(0, effectiveFlow);
        const rawSold = hasExplicitFlow
          ? totalSold
          : Math.max(0, -effectiveFlow);
        const sellProceeds = Math.max(rawSold, vaultRealizedSold);

        // 1. Credit internal broker cash inflows (SELL proceeds + net dividends)
        runningBrokerCash += sellProceeds + netDividends;

        // 2. Fund BUYs from broker cash first; only a shortfall requires a bank deposit
        runningBrokerCash -= buyCost;
        if (runningBrokerCash < 0) {
          externalDeposit = -runningBrokerCash;
          runningBrokerCash = 0;
        }

        // 3. Record actual logged bank withdrawals
        if (moneyOut > 0) {
          externalWithdrawal = moneyOut;
          runningBrokerCash = Math.max(0, runningBrokerCash - moneyOut);
        }
      } else {
        // First valued month: initial cost basis is already the starting outflow;
        // credit first-month net dividends to brokerCash so they carry into month 2.
        runningBrokerCash = Math.max(cashAvailable, 0) + netDividends;
        if (moneyOut > 0) {
          externalWithdrawal = moneyOut;
          runningBrokerCash = Math.max(0, runningBrokerCash - moneyOut);
        }
      }
    }

    const closingEffectiveTotal = hasValuation
      ? portfolioValue + Math.max(cashAvailable, runningBrokerCash)
      : prevEffectiveTotalVal;

    if (hasValuation) {
      prevEffectiveTotalVal = closingEffectiveTotal;
    }

    const netCashReturn = realizedGain + dividends;
    const [, mNum] = ym.split("-");

    return {
      yearMonth: ym,
      label: yearMonthLabel(ym),
      monthShort: MONTH_NUM_TO_NAME[mNum] || mNum,
      financialYear: fy,
      portfolioValue,
      cashAvailable,
      investedCost,
      unrealizedGain,
      unrealizedGainPct,
      organicGrowth,
      organicGrowthPct,
      cumulativeGrowth: 0,
      netCapitalFlow,
      totalAdded,
      totalSold,
      realizedGain,
      realizedGainPct,
      dividends,
      netCashReturn,
      hasValuation,
      _startVal: startVal,
      _effectiveFlow: effectiveFlow,
      _hasExplicitFlow: hasExplicitFlow,
      _hadPriorValuation: hadPriorValuation,
      _moneyOut: moneyOut,
      _openingEffectiveTotal: openingEffectiveTotal,
      _closingEffectiveTotal: closingEffectiveTotal,
      _externalDeposit: externalDeposit,
      _externalWithdrawal: externalWithdrawal,
    };
  });

  // 5. Filter to selectedFY and recompute cumulative growth within scope
  let runningCumulativeGrowth = 0;
  const scopedInternalRows = fullMonthlyRows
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

  const monthlyRows: MonthlyOverviewRow[] = scopedInternalRows.map(
    ({
      _startVal: _s,
      _effectiveFlow: _f,
      _hasExplicitFlow: _e,
      _hadPriorValuation: _p,
      _moneyOut: _m,
      _openingEffectiveTotal: _o,
      _closingEffectiveTotal: _c,
      _externalDeposit: _d,
      _externalWithdrawal: _w,
      ...row
    }) => row
  );

  // 6. Dividend Yield by Stock — matches Vault StocksDashboard.tsx (fyDividends + snapshot cost base)
  // Using data.dividends as the primary source ensures per-stock dividends sum identically to the KPI total.
  const scopedDividends = data.dividends.filter(
    (d) => selectedFY === "ALL" || d.financialYear === selectedFY
  );
  const scopedDivGains: StockDividendGain[] = (data.dividendGains || []).filter(
    (g) =>
      selectedFY === "ALL" ||
      yearMonthToFY(g.dividendReceivedDate.slice(0, 7)) === selectedFY
  );

  const scopedSnapshots = sortedSnapshots.filter(
    (s) => selectedFY === "ALL" || s.financialYear === selectedFY
  );

  // Also index dividendGains invested amounts by normalized ticker for cost fallback
  const divGainsCostByTicker = new Map<string, number>();
  scopedDivGains.forEach((g) => {
    const key = normalizeDividendTicker(g.stock);
    divGainsCostByTicker.set(
      key,
      Math.max(divGainsCostByTicker.get(key) || 0, g.totalAmount)
    );
  });

  let dividendStocks: ComputedDividendStock[] = [];

  if (scopedDividends.length > 0) {
    const groups = new Map<
      string,
      { total: number; count: number; latestYM: string }
    >();

    scopedDividends.forEach((d) => {
      const key = normalizeDividendTicker(d.security);
      const ym = fyMonthToYearMonth(d.financialYear, d.month);
      const cur = groups.get(key) || { total: 0, count: 0, latestYM: ym };
      cur.total += d.amount;
      cur.count += 1;
      if (ym > cur.latestYM) cur.latestYM = ym;
      groups.set(key, cur);
    });

    const grandTotalDiv = scopedDividends.reduce((s, d) => s + d.amount, 0);

    dividendStocks = Array.from(groups.entries())
      .map(([security, info]) => {
        // Match Vault's fyYieldData cost lookup: snapshot at latest dividend month, else latest snapshot containing the security
        const snapsWithSec = scopedSnapshots.filter((s) =>
          s.holdings.some((h) => normalizeDividendTicker(h.security) === security)
        );

        let investedBase = 0;
        if (snapsWithSec.length > 0) {
          const targetSnap =
            snapsWithSec.find((s) => s.yearMonth === info.latestYM) ||
            snapsWithSec[snapsWithSec.length - 1];
          const holding = targetSnap.holdings.find(
            (h) => normalizeDividendTicker(h.security) === security
          );
          if (holding) investedBase = holding.totalCost;
        }

        if (investedBase <= 0) {
          investedBase = divGainsCostByTicker.get(security) || 0;
        }

        const grossYieldPct =
          investedBase > 0 ? (info.total / investedBase) * 100 : 0;
        const netYieldPct = grossYieldPct * 0.85; // 15% WHT

        return {
          stock: security,
          payoutCount: info.count,
          totalDividend: info.total,
          investedBase,
          grossYieldPct,
          netYieldPct,
          annualYieldPct: grossYieldPct,
          latestDate: `${info.latestYM}-01`,
          sharePct: grandTotalDiv > 0 ? (info.total / grandTotalDiv) * 100 : 0,
        };
      })
      .sort((a, b) => b.totalDividend - a.totalDividend);
  } else if (scopedDivGains.length > 0) {
    const groups = new Map<string, StockDividendGain[]>();
    scopedDivGains.forEach((g) => {
      const key = normalizeDividendTicker(g.stock);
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

        return {
          stock,
          payoutCount: list.length,
          totalDividend,
          investedBase,
          grossYieldPct,
          netYieldPct: grossYieldPct * 0.85,
          annualYieldPct: grossYieldPct,
          latestDate: list[0].dividendReceivedDate,
          sharePct: grandTotalDiv > 0 ? (totalDividend / grandTotalDiv) * 100 : 0,
        };
      })
      .sort((a, b) => b.totalDividend - a.totalDividend);
  }

  // 7. Hero KPI Aggregates
  const valuedRows = monthlyRows.filter((r) => r.hasValuation);
  const latestRow = valuedRows.slice(-1)[0] || monthlyRows.slice(-1)[0];

  const portfolioValue = latestRow?.portfolioValue ?? 0;
  const cashAvailable = latestRow?.cashAvailable ?? 0;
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

  // Realized gains KPI (exact match with monthlyRows sum)
  let totalRealizedGain = 0;
  let totalProratedCost = 0;
  let totalDollarYears = 0;
  scopedRealizedTrades.forEach((t) => {
    totalRealizedGain += t.absoluteGain;
    totalProratedCost += t.proratedBuyCost;
    totalDollarYears += t.proratedBuyCost * (t.daysHeld / 365.25);
  });
  if (!hasRealizedLedger) {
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

  // Dividends KPI (exact match with Vault fyTotals: totalDividends / latestSnap.totalCost)
  const totalDividendsFromMonthly = monthlyRows.reduce(
    (s, r) => s + r.dividends,
    0
  );
  const totalDividendsFromStocks = dividendStocks.reduce(
    (s, d) => s + d.totalDividend,
    0
  );
  const totalDividends =
    totalDividendsFromStocks > 0
      ? totalDividendsFromStocks
      : totalDividendsFromMonthly;
  const dividendPayoutCount =
    scopedDividends.length > 0
      ? scopedDividends.length
      : scopedDivGains.length;

  const grossDividendYieldPct =
    investedCost > 0 ? (totalDividends / investedCost) * 100 : 0;
  const netDividendYieldPct = grossDividendYieldPct * 0.85;

  const netCashReturn = totalRealizedGain + totalDividends;
  const absCashSum = Math.abs(totalRealizedGain) + Math.abs(totalDividends);
  const realizedSharePct =
    absCashSum > 0 ? (Math.abs(totalRealizedGain) / absCashSum) * 100 : 50;
  const dividendSharePct =
    absCashSum > 0 ? (Math.abs(totalDividends) / absCashSum) * 100 : 50;

  // 8. Portfolio TWRR & XIRR using the chronological running brokerCash ledger:
  //    Surplus SELL proceeds (reconciled with Vault realizedGains) + Net Dividends (15% WHT)
  //    carry forward across months; only brokerCash shortfalls count as external bank deposits,
  //    and Vault moneyOut entries count as external withdrawals.
  const scopedValuedInternal = scopedInternalRows.filter((r) => r.hasValuation);
  const returnPeriodMonths = scopedValuedInternal.length;

  let twrrCumulativePct: number | null = null;
  let twrrAnnualizedPct: number | null = null;
  let xirrPct: number | null = null;

  if (returnPeriodMonths > 0) {
    let twrrFactor = 1;
    let validSubPeriods = 0;

    for (const r of scopedValuedInternal) {
      const startTotal = r._openingEffectiveTotal;
      const endTotal = r._closingEffectiveTotal;
      const netExternalInflow = r._externalDeposit - r._externalWithdrawal;
      const base =
        startTotal + 0.5 * netExternalInflow > 0
          ? startTotal + 0.5 * netExternalInflow
          : startTotal > 0
            ? startTotal
            : r.investedCost;

      if (base > 0) {
        const subReturn = (endTotal - startTotal - netExternalInflow) / base;
        if (Number.isFinite(subReturn) && 1 + subReturn > 0) {
          twrrFactor *= 1 + subReturn;
          validSubPeriods += 1;
        }
      }
    }

    if (validSubPeriods > 0) {
      twrrCumulativePct = (twrrFactor - 1) * 100;
      if (validSubPeriods >= 2 && twrrFactor > 0) {
        twrrAnnualizedPct =
          (Math.pow(twrrFactor, 12 / validSubPeriods) - 1) * 100;
      }
    }

    // Build XIRR cash flow schedule (external bank transfers only):
    //  - Opening total value (market value + carried broker cash) as negative outflow at period start
    //  - Reconstructed external deposits (brokerCash shortfalls) as negative outflows at mid-month
    //  - Logged Vault withdrawals (moneyOut > 0) as positive inflows at mid-month
    //  - Closing total value (market value + remaining broker cash) as positive terminal inflow
    const firstValued = scopedValuedInternal[0];
    const lastValued = scopedValuedInternal[scopedValuedInternal.length - 1];
    const xirrFlows: CashFlowPoint[] = [];

    const initialOutflow =
      firstValued._openingEffectiveTotal > 0
        ? firstValued._openingEffectiveTotal
        : firstValued.investedCost > 0
          ? firstValued.investedCost
          : firstValued.portfolioValue;

    if (initialOutflow > 0) {
      xirrFlows.push({
        date: ymStartDate(firstValued.yearMonth),
        amount: -initialOutflow,
      });
    }

    for (const r of scopedValuedInternal) {
      const mid = ymMidDate(r.yearMonth);
      if (r._externalDeposit > 0) {
        xirrFlows.push({
          date: mid,
          amount: -r._externalDeposit,
        });
      }
      if (r._externalWithdrawal > 0) {
        xirrFlows.push({
          date: mid,
          amount: r._externalWithdrawal,
        });
      }
    }

    const terminalInflow = lastValued._closingEffectiveTotal;
    if (terminalInflow > 0) {
      xirrFlows.push({
        date: ymEndDate(lastValued.yearMonth),
        amount: terminalInflow,
      });
    }

    xirrPct = computeXirr(xirrFlows);
  }

  return {
    availableFYs,
    selectedFY,
    asOfLabel: latestRow ? latestRow.label : "No Data",
    kpis: {
      portfolioValue,
      cashAvailable,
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
      xirrPct,
      twrrCumulativePct,
      twrrAnnualizedPct,
      returnPeriodMonths,
    },
    monthlyRows,
    dividendStocks,
    realizedTrades: scopedRealizedTrades,
  };
}
