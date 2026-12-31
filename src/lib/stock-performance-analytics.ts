import type { StockHolding, StocksDBState } from "./types";
import type { SheetTransaction } from "./sheets";
import { normalizeSheetTicker } from "./sheets";
import { fyMonthToYearMonth, yearMonthLabel } from "./analytics";

export interface TrackedStockConfig {
  ticker: string;
  isNew?: boolean;
}

export const TRACKED_STOCKS: ReadonlyArray<TrackedStockConfig> = [
  { ticker: "LLUB" },
  { ticker: "CTC" },
  { ticker: "SAMP" },
  { ticker: "COMB" },
  { ticker: "LFIN", isNew: true },
  { ticker: "CCS" },
  { ticker: "DIAL" },
  { ticker: "DIST", isNew: true },
  { ticker: "TYRE" },
  { ticker: "WATA" },
];

export type PriceSource = "manual" | "snapshot" | "last_tx" | "none";

export type YearCohortStatus = "open" | "partial" | "realized" | "none";

export interface TransactionPerformanceItem {
  id: string;
  yearMonth: string;
  year: string;
  date: string;
  type: "BUY" | "SELL";
  quantity: number;
  price: number;
  effectivePrice: number; // amount / quantity (includes brokerage/fees)
  amount: number;
  remainingQty: number;
  priceDiff: number; // currentPrice - effectivePrice (for BUY)
  gain: number; // unrealized gain at currentPrice (or realized for SELL)
  gainPct: number;
}

export interface StockYearPerformance {
  year: string; // e.g. "2025", "2026"
  hasTransactions: boolean;
  buyCount: number;
  sellCount: number;
  // Raw BUY transactions done within this year
  boughtQty: number;
  boughtCost: number;
  avgBuyPrice: number; // boughtCost / boughtQty (effective cost per share)
  avgTradePrice: number; // weighted trade price excluding brokerage
  // Lot state for buys done within this year
  openQty: number;
  openCost: number;
  soldQty: number;
  soldCost: number;
  realizedProceeds: number;
  realizedGain: number;
  // Valuation of open lots from this year at current price
  currentValueOfOpen: number;
  unrealizedGain: number;
  // Combined performance of transactions done in this year (at current price + any realized exit)
  totalGain: number;
  totalGainPct: number;
  // Per-share delta vs current price (or vs avg exit price if fully realized)
  priceDeltaPerShare: number;
  avgExitPrice: number | null;
  status: YearCohortStatus;
  // Optional within-year snapshot growth (if a snapshot exists in that calendar year)
  yearEndPrice: number | null;
  yearEndLabel: string | null;
  withinYearGain: number | null;
  withinYearGainPct: number | null;
}

export interface StockPerformanceRow {
  ticker: string;
  isNew: boolean;
  // Price info
  currentPrice: number;
  defaultPrice: number;
  priceSource: PriceSource;
  priceAsOf: string;
  // Current open position (from FIFO ledger)
  heldQty: number;
  openCost: number;
  openAvgPrice: number;
  currentMarketValue: number;
  unrealizedGain: number;
  unrealizedGainPct: number;
  openPriceDelta: number; // currentPrice - openAvgPrice
  // All-time totals (across all BUY transactions, including any closed/realized lots)
  totalBoughtQty: number;
  totalBoughtCost: number;
  allTimeAvgBuyPrice: number;
  totalRealizedGain: number;
  allTimeTotalGain: number; // unrealizedGain + totalRealizedGain
  allTimeTotalGainPct: number; // allTimeTotalGain / totalBoughtCost * 100
  allTimePriceDelta: number;
  totalDividends: number;
  buyCount: number;
  sellCount: number;
  // Per-year breakdown keyed by calendar year ("2025", "2026", ...)
  byYear: Record<string, StockYearPerformance>;
  transactions: TransactionPerformanceItem[];
}

export interface YearAggregateSummary {
  year: string;
  stockCount: number;
  boughtCost: number;
  currentValueOfOpen: number;
  realizedProceeds: number;
  unrealizedGain: number;
  realizedGain: number;
  totalGain: number;
  totalGainPct: number;
  buyCount: number;
}

export interface StockPerformanceDashboardData {
  years: string[]; // sorted ascending, e.g. ["2025", "2026"]
  rows: StockPerformanceRow[];
  yearSummaries: YearAggregateSummary[];
  totals: {
    totalBoughtCost: number;
    openCost: number;
    currentMarketValue: number;
    unrealizedGain: number;
    unrealizedGainPct: number;
    totalRealizedGain: number;
    allTimeTotalGain: number;
    allTimeTotalGainPct: number;
    totalDividends: number;
    positiveStocks: number;
    trackedCount: number;
    bestStock: { ticker: string; gainPct: number; gain: number } | null;
    worstStock: { ticker: string; gainPct: number; gain: number } | null;
    snapshotAsOf: string | null;
  };
}

interface FifoLot {
  txId: string;
  year: string;
  originalQty: number;
  remainingQty: number;
  unitCost: number;
  originalCost: number;
}

function getHoldingPrice(h: StockHolding): number {
  if (h.tradedPrice > 0) return h.tradedPrice;
  if (h.quantity > 0 && h.marketValue > 0) return h.marketValue / h.quantity;
  return 0;
}

export function buildStockPerformanceDashboard(
  rawData: StocksDBState,
  sheetTransactions: SheetTransaction[],
  priceOverrides: Record<string, number> = {}
): StockPerformanceDashboardData {
  const trackedSet = new Set(TRACKED_STOCKS.map((s) => s.ticker));

  // 1. Index snapshot prices chronologically: latest price overall & latest price per calendar year
  const sortedSnapshots = [...(rawData.snapshots || [])]
    .map((s) => ({
      ...s,
      yearMonth: fyMonthToYearMonth(s.financialYear, s.month),
    }))
    .sort((a, b) => a.yearMonth.localeCompare(b.yearMonth));

  const latestSnapPrice = new Map<
    string,
    { price: number; label: string; yearMonth: string }
  >();
  const yearEndSnapPrice = new Map<
    string,
    Map<string, { price: number; label: string }>
  >();

  let latestSnapshotAsOf: string | null = null;

  for (const snap of sortedSnapshots) {
    if (!snap.holdings || snap.holdings.length === 0) continue;
    const calYear = snap.yearMonth.slice(0, 4);
    const label = yearMonthLabel(snap.yearMonth);
    latestSnapshotAsOf = label;

    for (const h of snap.holdings) {
      const ticker = normalizeSheetTicker(h.security);
      if (!trackedSet.has(ticker)) continue;
      const price = getHoldingPrice(h);
      if (price <= 0) continue;

      latestSnapPrice.set(ticker, { price, label, yearMonth: snap.yearMonth });
      let byYearMap = yearEndSnapPrice.get(ticker);
      if (!byYearMap) {
        byYearMap = new Map();
        yearEndSnapPrice.set(ticker, byYearMap);
      }
      byYearMap.set(calYear, { price, label });
    }
  }

  // 2. Index dividends per tracked stock (all-time)
  const dividendsByTicker = new Map<string, number>();
  for (const d of rawData.dividends || []) {
    const ticker = normalizeSheetTicker(d.security);
    if (!trackedSet.has(ticker)) continue;
    dividendsByTicker.set(ticker, (dividendsByTicker.get(ticker) || 0) + d.amount);
  }

  // 3. Group sheet transactions by tracked ticker and collect all calendar years
  const txsByTicker = new Map<string, SheetTransaction[]>();
  const yearSet = new Set<string>();

  for (const tx of sheetTransactions) {
    const ticker = normalizeSheetTicker(tx.ticker);
    if (!trackedSet.has(ticker)) continue;
    const year = tx.yearMonth.slice(0, 4);
    if (/^\d{4}$/.test(year)) {
      yearSet.add(year);
    }
    const list = txsByTicker.get(ticker) || [];
    list.push(tx);
    txsByTicker.set(ticker, list);
  }

  const years = Array.from(yearSet).sort();

  // 4. Compute FIFO & per-year performance for each tracked stock
  const rows: StockPerformanceRow[] = TRACKED_STOCKS.map((cfg) => {
    const { ticker, isNew = false } = cfg;
    const rawTxs = [...(txsByTicker.get(ticker) || [])].sort((a, b) =>
      a.yearMonth.localeCompare(b.yearMonth)
    );

    // Resolve default & active current price
    const snapInfo = latestSnapPrice.get(ticker);
    const lastTx = rawTxs[rawTxs.length - 1];
    let defaultPrice = 0;
    let defaultSource: PriceSource = "none";
    let priceAsOf = "—";

    if (snapInfo && snapInfo.price > 0) {
      defaultPrice = snapInfo.price;
      defaultSource = "snapshot";
      priceAsOf = snapInfo.label;
    } else if (lastTx && lastTx.price > 0) {
      defaultPrice = lastTx.price;
      defaultSource = "last_tx";
      priceAsOf = yearMonthLabel(lastTx.yearMonth);
    }

    const override = priceOverrides[ticker];
    const hasManual = typeof override === "number" && Number.isFinite(override) && override > 0;
    const currentPrice = hasManual ? override : defaultPrice;
    const priceSource: PriceSource = hasManual ? "manual" : defaultSource;

    // FIFO lot simulation
    const fifoLots: FifoLot[] = [];
    const lotByTxId = new Map<string, FifoLot>();

    // Per-year accumulators
    const yearAcc = new Map<
      string,
      {
        buyCount: number;
        sellCount: number;
        boughtQty: number;
        boughtCost: number;
        tradeValueSum: number;
        soldQty: number;
        soldCost: number;
        realizedProceeds: number;
        realizedGain: number;
      }
    >();

    const getYearAcc = (y: string) => {
      let a = yearAcc.get(y);
      if (!a) {
        a = {
          buyCount: 0,
          sellCount: 0,
          boughtQty: 0,
          boughtCost: 0,
          tradeValueSum: 0,
          soldQty: 0,
          soldCost: 0,
          realizedProceeds: 0,
          realizedGain: 0,
        };
        yearAcc.set(y, a);
      }
      return a;
    };

    let buyCount = 0;
    let sellCount = 0;
    let totalBoughtQty = 0;
    let totalBoughtCost = 0;
    let totalRealizedGain = 0;

    const txRealizedMap = new Map<string, { gain: number; costBasis: number }>();

    for (const tx of rawTxs) {
      const y = tx.yearMonth.slice(0, 4);
      const acc = getYearAcc(y);

      if (tx.type === "BUY") {
        buyCount += 1;
        acc.buyCount += 1;
        acc.boughtQty += tx.quantity;
        acc.boughtCost += tx.amount;
        acc.tradeValueSum += tx.quantity * tx.price;
        totalBoughtQty += tx.quantity;
        totalBoughtCost += tx.amount;

        const lot: FifoLot = {
          txId: tx.id,
          year: y,
          originalQty: tx.quantity,
          remainingQty: tx.quantity,
          unitCost: tx.quantity > 0 ? tx.amount / tx.quantity : 0,
          originalCost: tx.amount,
        };
        fifoLots.push(lot);
        lotByTxId.set(tx.id, lot);
      } else {
        sellCount += 1;
        acc.sellCount += 1;

        let qtyToSell = tx.quantity;
        const netSellPricePerShare = tx.quantity > 0 ? tx.amount / tx.quantity : 0;
        let sellCostBasis = 0;
        let sellGain = 0;

        for (const lot of fifoLots) {
          if (qtyToSell <= 0) break;
          if (lot.remainingQty <= 0) continue;

          const take = Math.min(lot.remainingQty, qtyToSell);
          const costPortion = take * lot.unitCost;
          const proceedsPortion = take * netSellPricePerShare;
          const gainPortion = proceedsPortion - costPortion;

          lot.remainingQty -= take;
          qtyToSell -= take;

          sellCostBasis += costPortion;
          sellGain += gainPortion;

          const buyYearAcc = getYearAcc(lot.year);
          buyYearAcc.soldQty += take;
          buyYearAcc.soldCost += costPortion;
          buyYearAcc.realizedProceeds += proceedsPortion;
          buyYearAcc.realizedGain += gainPortion;
        }

        // If sheet had a sell without prior buys in sheet, fall back to sheet realizedPnl
        if (sellCostBasis === 0 && tx.realizedPnl !== undefined) {
          sellGain = tx.realizedPnl;
          sellCostBasis = Math.max(0, tx.amount - tx.realizedPnl);
        }

        totalRealizedGain += sellGain;
        txRealizedMap.set(tx.id, { gain: sellGain, costBasis: sellCostBasis });
      }
    }

    // Open lots summary (overall and per buy-year)
    const openByYear = new Map<string, { qty: number; cost: number }>();
    let heldQty = 0;
    let openCost = 0;

    for (const lot of fifoLots) {
      if (lot.remainingQty <= 0) continue;
      const remCost = lot.remainingQty * lot.unitCost;
      heldQty += lot.remainingQty;
      openCost += remCost;

      const cur = openByYear.get(lot.year) || { qty: 0, cost: 0 };
      cur.qty += lot.remainingQty;
      cur.cost += remCost;
      openByYear.set(lot.year, cur);
    }

    const openAvgPrice = heldQty > 0 ? openCost / heldQty : 0;
    const currentMarketValue = heldQty * currentPrice;
    const unrealizedGain = heldQty > 0 ? currentMarketValue - openCost : 0;
    const unrealizedGainPct = openCost > 0 ? (unrealizedGain / openCost) * 100 : 0;
    const openPriceDelta = heldQty > 0 ? currentPrice - openAvgPrice : 0;

    const allTimeAvgBuyPrice =
      totalBoughtQty > 0 ? totalBoughtCost / totalBoughtQty : 0;
    const allTimeTotalGain = unrealizedGain + totalRealizedGain;
    const allTimeTotalGainPct =
      totalBoughtCost > 0 ? (allTimeTotalGain / totalBoughtCost) * 100 : 0;
    const allTimePriceDelta =
      totalBoughtQty > 0 ? currentPrice - allTimeAvgBuyPrice : 0;

    // Build per-year performance records
    const byYear: Record<string, StockYearPerformance> = {};
    const tickerYearSnaps = yearEndSnapPrice.get(ticker);

    for (const y of years) {
      const acc = yearAcc.get(y);
      const open = openByYear.get(y) || { qty: 0, cost: 0 };

      if (!acc || acc.boughtQty <= 0) {
        byYear[y] = {
          year: y,
          hasTransactions: Boolean(acc && (acc.buyCount > 0 || acc.sellCount > 0)),
          buyCount: acc?.buyCount || 0,
          sellCount: acc?.sellCount || 0,
          boughtQty: 0,
          boughtCost: 0,
          avgBuyPrice: 0,
          avgTradePrice: 0,
          openQty: 0,
          openCost: 0,
          soldQty: 0,
          soldCost: 0,
          realizedProceeds: 0,
          realizedGain: 0,
          currentValueOfOpen: 0,
          unrealizedGain: 0,
          totalGain: 0,
          totalGainPct: 0,
          priceDeltaPerShare: 0,
          avgExitPrice: null,
          status: "none",
          yearEndPrice: tickerYearSnaps?.get(y)?.price ?? null,
          yearEndLabel: tickerYearSnaps?.get(y)?.label ?? null,
          withinYearGain: null,
          withinYearGainPct: null,
        };
        continue;
      }

      const avgBuyPrice = acc.boughtCost / acc.boughtQty;
      const avgTradePrice = acc.tradeValueSum / acc.boughtQty;
      const currentValueOfOpen = open.qty * currentPrice;
      const yUnrealized = open.qty > 0 ? currentValueOfOpen - open.cost : 0;
      const yTotalGain = yUnrealized + acc.realizedGain;
      const yTotalGainPct =
        acc.boughtCost > 0 ? (yTotalGain / acc.boughtCost) * 100 : 0;

      const avgExitPrice =
        acc.soldQty > 0 ? acc.realizedProceeds / acc.soldQty : null;

      let status: YearCohortStatus = "open";
      if (open.qty <= 0 && acc.soldQty > 0) {
        status = "realized";
      } else if (open.qty > 0 && acc.soldQty > 0) {
        status = "partial";
      }

      // Per-share delta: if open, currentPrice - avgBuyPrice; if fully realized, avgExitPrice - avgBuyPrice
      const priceDeltaPerShare =
        status === "realized" && avgExitPrice !== null
          ? avgExitPrice - avgBuyPrice
          : currentPrice - avgBuyPrice;

      // Within-year snapshot growth (if we have a snapshot in that calendar year)
      const snapEnd = tickerYearSnaps?.get(y);
      let withinYearGain: number | null = null;
      let withinYearGainPct: number | null = null;
      if (snapEnd && snapEnd.price > 0) {
        withinYearGain = acc.boughtQty * snapEnd.price - acc.boughtCost;
        withinYearGainPct =
          acc.boughtCost > 0 ? (withinYearGain / acc.boughtCost) * 100 : 0;
      }

      byYear[y] = {
        year: y,
        hasTransactions: true,
        buyCount: acc.buyCount,
        sellCount: acc.sellCount,
        boughtQty: acc.boughtQty,
        boughtCost: acc.boughtCost,
        avgBuyPrice,
        avgTradePrice,
        openQty: open.qty,
        openCost: open.cost,
        soldQty: acc.soldQty,
        soldCost: acc.soldCost,
        realizedProceeds: acc.realizedProceeds,
        realizedGain: acc.realizedGain,
        currentValueOfOpen,
        unrealizedGain: yUnrealized,
        totalGain: yTotalGain,
        totalGainPct: yTotalGainPct,
        priceDeltaPerShare,
        avgExitPrice,
        status,
        yearEndPrice: snapEnd?.price ?? null,
        yearEndLabel: snapEnd?.label ?? null,
        withinYearGain,
        withinYearGainPct,
      };
    }

    // Build per-transaction breakdown
    const transactions: TransactionPerformanceItem[] = rawTxs.map((tx) => {
      const effectivePrice = tx.quantity > 0 ? tx.amount / tx.quantity : tx.price;
      if (tx.type === "BUY") {
        const lot = lotByTxId.get(tx.id);
        const remQty = lot ? lot.remainingQty : tx.quantity;
        const priceDiff = currentPrice - effectivePrice;
        const gain = tx.quantity * currentPrice - tx.amount;
        const gainPct = tx.amount > 0 ? (gain / tx.amount) * 100 : 0;
        return {
          id: tx.id,
          yearMonth: tx.yearMonth,
          year: tx.yearMonth.slice(0, 4),
          date: tx.date,
          type: "BUY",
          quantity: tx.quantity,
          price: tx.price,
          effectivePrice,
          amount: tx.amount,
          remainingQty: remQty,
          priceDiff,
          gain,
          gainPct,
        };
      } else {
        const r = txRealizedMap.get(tx.id) || { gain: tx.realizedPnl || 0, costBasis: 0 };
        const gainPct =
          r.costBasis > 0
            ? (r.gain / r.costBasis) * 100
            : tx.realizedPnlPct ?? 0;
        return {
          id: tx.id,
          yearMonth: tx.yearMonth,
          year: tx.yearMonth.slice(0, 4),
          date: tx.date,
          type: "SELL",
          quantity: tx.quantity,
          price: tx.price,
          effectivePrice,
          amount: tx.amount,
          remainingQty: 0,
          priceDiff: 0,
          gain: r.gain,
          gainPct,
        };
      }
    });

    return {
      ticker,
      isNew,
      currentPrice,
      defaultPrice,
      priceSource,
      priceAsOf,
      heldQty,
      openCost,
      openAvgPrice,
      currentMarketValue,
      unrealizedGain,
      unrealizedGainPct,
      openPriceDelta,
      totalBoughtQty,
      totalBoughtCost,
      allTimeAvgBuyPrice,
      totalRealizedGain,
      allTimeTotalGain,
      allTimeTotalGainPct,
      allTimePriceDelta,
      totalDividends: dividendsByTicker.get(ticker) || 0,
      buyCount,
      sellCount,
      byYear,
      transactions,
    };
  });

  // 5. Aggregate per-year summaries across all 10 tracked stocks
  const yearSummaries: YearAggregateSummary[] = years.map((y) => {
    let stockCount = 0;
    let boughtCost = 0;
    let currentValueOfOpen = 0;
    let realizedProceeds = 0;
    let unrealizedGain = 0;
    let realizedGain = 0;
    let buyCount = 0;

    for (const r of rows) {
      const yp = r.byYear[y];
      if (!yp || yp.boughtQty <= 0) continue;
      stockCount += 1;
      boughtCost += yp.boughtCost;
      currentValueOfOpen += yp.currentValueOfOpen;
      realizedProceeds += yp.realizedProceeds;
      unrealizedGain += yp.unrealizedGain;
      realizedGain += yp.realizedGain;
      buyCount += yp.buyCount;
    }

    const totalGain = unrealizedGain + realizedGain;
    const totalGainPct = boughtCost > 0 ? (totalGain / boughtCost) * 100 : 0;

    return {
      year: y,
      stockCount,
      boughtCost,
      currentValueOfOpen,
      realizedProceeds,
      unrealizedGain,
      realizedGain,
      totalGain,
      totalGainPct,
      buyCount,
    };
  });

  // 6. Overall 10-stock totals
  const totalBoughtCost = rows.reduce((s, r) => s + r.totalBoughtCost, 0);
  const openCost = rows.reduce((s, r) => s + r.openCost, 0);
  const currentMarketValue = rows.reduce((s, r) => s + r.currentMarketValue, 0);
  const unrealizedGain = rows.reduce((s, r) => s + r.unrealizedGain, 0);
  const unrealizedGainPct = openCost > 0 ? (unrealizedGain / openCost) * 100 : 0;
  const totalRealizedGain = rows.reduce((s, r) => s + r.totalRealizedGain, 0);
  const allTimeTotalGain = unrealizedGain + totalRealizedGain;
  const allTimeTotalGainPct =
    totalBoughtCost > 0 ? (allTimeTotalGain / totalBoughtCost) * 100 : 0;
  const totalDividends = rows.reduce((s, r) => s + r.totalDividends, 0);
  const positiveStocks = rows.filter((r) => r.allTimeTotalGain >= 0).length;

  const activeRows = rows.filter((r) => r.totalBoughtCost > 0);
  let bestStock: { ticker: string; gainPct: number; gain: number } | null = null;
  let worstStock: { ticker: string; gainPct: number; gain: number } | null = null;

  for (const r of activeRows) {
    if (!bestStock || r.allTimeTotalGainPct > bestStock.gainPct) {
      bestStock = {
        ticker: r.ticker,
        gainPct: r.allTimeTotalGainPct,
        gain: r.allTimeTotalGain,
      };
    }
    if (!worstStock || r.allTimeTotalGainPct < worstStock.gainPct) {
      worstStock = {
        ticker: r.ticker,
        gainPct: r.allTimeTotalGainPct,
        gain: r.allTimeTotalGain,
      };
    }
  }

  return {
    years,
    rows,
    yearSummaries,
    totals: {
      totalBoughtCost,
      openCost,
      currentMarketValue,
      unrealizedGain,
      unrealizedGainPct,
      totalRealizedGain,
      allTimeTotalGain,
      allTimeTotalGainPct,
      totalDividends,
      positiveStocks,
      trackedCount: rows.length,
      bestStock,
      worstStock,
      snapshotAsOf: latestSnapshotAsOf,
    },
  };
}
