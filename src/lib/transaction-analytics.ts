import type { SheetTransaction } from "./sheets";
import { yearMonthLabel, yearMonthToFY } from "./analytics";

export type MonthlyTransactionPoint = {
  yearMonth: string;
  label: string;
  financialYear: string;
  buyAmount: number;
  sellAmount: number;
  netFlow: number;
  buyCount: number;
  sellCount: number;
  totalCount: number;
  cumulativeBuy: number;
  cumulativeSell: number;
  cumulativeNet: number;
};

export type StockTransactionSummary = {
  ticker: string;
  buyAmount: number;
  sellAmount: number;
  netDeployed: number;
  totalTurnover: number;
  buyCount: number;
  sellCount: number;
  totalCount: number;
  buyQty: number;
  sellQty: number;
  avgBuyPrice: number;
  avgSellPrice: number;
  avgTicketSize: number;
  buySharePct: number;
  status: "accumulating" | "active" | "exited";
};

export type ConcentrationSlice = {
  name: string;
  value: number;
  sharePct: number;
  color: string;
  count: number;
};

export type TicketSizeBucket = {
  label: string;
  buyCount: number;
  sellCount: number;
  buyAmount: number;
  sellAmount: number;
};

export type TransactionDashboardData = {
  selectedFY: string;
  availableFYs: string[];
  monthlySeries: MonthlyTransactionPoint[];
  stockSeries: StockTransactionSummary[];
  concentrationSlices: ConcentrationSlice[];
  ticketSizeBuckets: TicketSizeBucket[];
  kpis: {
    totalBought: number;
    totalSold: number;
    netDeployed: number;
    totalTurnover: number;
    buyCount: number;
    sellCount: number;
    totalTrades: number;
    avgTradeSize: number;
    avgBuySize: number;
    avgSellSize: number;
    uniqueStocks: number;
    activeMonths: number;
    totalMonths: number;
    avgMonthlyBuy: number;
    sellToBuyRatioPct: number;
    top3ConcentrationPct: number;
    peakBuyMonth: { label: string; amount: number } | null;
    peakSellMonth: { label: string; amount: number } | null;
    mostActiveStock: {
      ticker: string;
      count: number;
      buyAmount: number;
      sellAmount: number;
    } | null;
    largestStock: {
      ticker: string;
      buyAmount: number;
      sharePct: number;
    } | null;
  };
};

const CONCENTRATION_COLORS = [
  "#3B5BDB", // Cobalt
  "#20C997", // Mint
  "#7950F2", // Violet
  "#F59F00", // Amber
  "#15AABF", // Cyan
  "#FA5252", // Coral
];

const OTHERS_COLOR = "#CBD5E1";

export function getSheetAvailableFYs(
  transactions: SheetTransaction[],
  months: string[] = []
): string[] {
  const fySet = new Set<string>();
  transactions.forEach((tx) => fySet.add(yearMonthToFY(tx.yearMonth)));
  months.forEach((ym) => fySet.add(yearMonthToFY(ym)));
  return Array.from(fySet).sort((a, b) => b.localeCompare(a));
}

export function buildTransactionDashboard(
  transactions: SheetTransaction[],
  months: string[],
  selectedFY: string
): TransactionDashboardData {
  const availableFYs = getSheetAvailableFYs(transactions, months);

  const scopedTxs = transactions.filter(
    (tx) => selectedFY === "ALL" || yearMonthToFY(tx.yearMonth) === selectedFY
  );

  // Build ordered timeline including zero-activity months from sheet headers
  const ymSet = new Set<string>();
  months.forEach((ym) => {
    if (selectedFY === "ALL" || yearMonthToFY(ym) === selectedFY) {
      ymSet.add(ym);
    }
  });
  scopedTxs.forEach((tx) => ymSet.add(tx.yearMonth));
  const orderedYMs = Array.from(ymSet).sort();

  const monthAgg = new Map<
    string,
    { buyAmount: number; sellAmount: number; buyCount: number; sellCount: number }
  >();
  orderedYMs.forEach((ym) => {
    monthAgg.set(ym, { buyAmount: 0, sellAmount: 0, buyCount: 0, sellCount: 0 });
  });

  scopedTxs.forEach((tx) => {
    const cur = monthAgg.get(tx.yearMonth) || {
      buyAmount: 0,
      sellAmount: 0,
      buyCount: 0,
      sellCount: 0,
    };
    if (tx.type === "BUY") {
      cur.buyAmount += tx.amount;
      cur.buyCount += 1;
    } else {
      cur.sellAmount += tx.amount;
      cur.sellCount += 1;
    }
    monthAgg.set(tx.yearMonth, cur);
  });

  let cumulativeBuy = 0;
  let cumulativeSell = 0;
  const monthlySeries: MonthlyTransactionPoint[] = orderedYMs.map((ym) => {
    const m = monthAgg.get(ym)!;
    const buyAmount = Math.round(m.buyAmount);
    const sellAmount = Math.round(m.sellAmount);
    const netFlow = buyAmount - sellAmount;
    cumulativeBuy += buyAmount;
    cumulativeSell += sellAmount;
    return {
      yearMonth: ym,
      label: yearMonthLabel(ym),
      financialYear: yearMonthToFY(ym),
      buyAmount,
      sellAmount,
      netFlow,
      buyCount: m.buyCount,
      sellCount: m.sellCount,
      totalCount: m.buyCount + m.sellCount,
      cumulativeBuy,
      cumulativeSell,
      cumulativeNet: cumulativeBuy - cumulativeSell,
    };
  });

  // Aggregate per stock
  const stockAgg = new Map<
    string,
    {
      buyAmount: number;
      sellAmount: number;
      buyCount: number;
      sellCount: number;
      buyQty: number;
      sellQty: number;
    }
  >();

  let totalBought = 0;
  let totalSold = 0;
  let buyCount = 0;
  let sellCount = 0;

  scopedTxs.forEach((tx) => {
    const cur = stockAgg.get(tx.ticker) || {
      buyAmount: 0,
      sellAmount: 0,
      buyCount: 0,
      sellCount: 0,
      buyQty: 0,
      sellQty: 0,
    };
    if (tx.type === "BUY") {
      cur.buyAmount += tx.amount;
      cur.buyCount += 1;
      cur.buyQty += tx.quantity;
      totalBought += tx.amount;
      buyCount += 1;
    } else {
      cur.sellAmount += tx.amount;
      cur.sellCount += 1;
      cur.sellQty += tx.quantity;
      totalSold += tx.amount;
      sellCount += 1;
    }
    stockAgg.set(tx.ticker, cur);
  });

  const stockSeries: StockTransactionSummary[] = Array.from(stockAgg.entries())
    .map(([ticker, s]) => {
      const totalCount = s.buyCount + s.sellCount;
      const totalTurnover = s.buyAmount + s.sellAmount;
      const netDeployed = s.buyAmount - s.sellAmount;
      const status: StockTransactionSummary["status"] =
        s.sellCount === 0
          ? "accumulating"
          : s.buyCount === 0 || s.sellAmount >= s.buyAmount * 0.95
            ? "exited"
            : "active";

      return {
        ticker,
        buyAmount: Math.round(s.buyAmount),
        sellAmount: Math.round(s.sellAmount),
        netDeployed: Math.round(netDeployed),
        totalTurnover: Math.round(totalTurnover),
        buyCount: s.buyCount,
        sellCount: s.sellCount,
        totalCount,
        buyQty: s.buyQty,
        sellQty: s.sellQty,
        avgBuyPrice: s.buyQty > 0 ? s.buyAmount / s.buyQty : 0,
        avgSellPrice: s.sellQty > 0 ? s.sellAmount / s.sellQty : 0,
        avgTicketSize: totalCount > 0 ? totalTurnover / totalCount : 0,
        buySharePct: totalBought > 0 ? (s.buyAmount / totalBought) * 100 : 0,
        status,
      };
    })
    .sort((a, b) => b.totalTurnover - a.totalTurnover);

  // Concentration slices (Top 6 by Buy Amount + Others)
  const stocksByBuy = [...stockSeries]
    .filter((s) => s.buyAmount > 0)
    .sort((a, b) => b.buyAmount - a.buyAmount);

  const top6 = stocksByBuy.slice(0, 6);
  const rest = stocksByBuy.slice(6);

  const concentrationSlices: ConcentrationSlice[] = top6.map((s, idx) => ({
    name: s.ticker,
    value: s.buyAmount,
    sharePct: s.buySharePct,
    color: CONCENTRATION_COLORS[idx % CONCENTRATION_COLORS.length],
    count: s.buyCount,
  }));

  if (rest.length > 0) {
    const othersVal = rest.reduce((sum, s) => sum + s.buyAmount, 0);
    const othersCount = rest.reduce((sum, s) => sum + s.buyCount, 0);
    concentrationSlices.push({
      name: `Others (${rest.length})`,
      value: othersVal,
      sharePct: totalBought > 0 ? (othersVal / totalBought) * 100 : 0,
      color: OTHERS_COLOR,
      count: othersCount,
    });
  }

  const top3ConcentrationPct = stocksByBuy
    .slice(0, 3)
    .reduce((sum, s) => sum + s.buySharePct, 0);

  // Ticket size distribution buckets
  const bucketDefs = [
    { label: "< 50K", min: 0, max: 50_000 },
    { label: "50K–100K", min: 50_000, max: 100_000 },
    { label: "100K–150K", min: 100_000, max: 150_000 },
    { label: "150K–250K", min: 150_000, max: 250_000 },
    { label: "250K+", min: 250_000, max: Infinity },
  ];

  const ticketSizeBuckets: TicketSizeBucket[] = bucketDefs.map((b) => ({
    label: b.label,
    buyCount: 0,
    sellCount: 0,
    buyAmount: 0,
    sellAmount: 0,
  }));

  scopedTxs.forEach((tx) => {
    const idx = bucketDefs.findIndex(
      (b) => tx.amount >= b.min && tx.amount < b.max
    );
    const bucket = ticketSizeBuckets[idx >= 0 ? idx : ticketSizeBuckets.length - 1];
    if (tx.type === "BUY") {
      bucket.buyCount += 1;
      bucket.buyAmount += tx.amount;
    } else {
      bucket.sellCount += 1;
      bucket.sellAmount += tx.amount;
    }
  });

  // Peak months & highlights
  let peakBuyMonth: { label: string; amount: number } | null = null;
  let peakSellMonth: { label: string; amount: number } | null = null;
  let activeMonths = 0;

  monthlySeries.forEach((m) => {
    if (m.totalCount > 0) activeMonths += 1;
    if (m.buyAmount > 0 && (!peakBuyMonth || m.buyAmount > peakBuyMonth.amount)) {
      peakBuyMonth = { label: m.label, amount: m.buyAmount };
    }
    if (m.sellAmount > 0 && (!peakSellMonth || m.sellAmount > peakSellMonth.amount)) {
      peakSellMonth = { label: m.label, amount: m.sellAmount };
    }
  });

  const mostActiveRaw = [...stockSeries].sort(
    (a, b) => b.totalCount - a.totalCount || b.totalTurnover - a.totalTurnover
  )[0];
  const mostActiveStock = mostActiveRaw
    ? {
        ticker: mostActiveRaw.ticker,
        count: mostActiveRaw.totalCount,
        buyAmount: mostActiveRaw.buyAmount,
        sellAmount: mostActiveRaw.sellAmount,
      }
    : null;

  const largestRaw = stocksByBuy[0];
  const largestStock = largestRaw
    ? {
        ticker: largestRaw.ticker,
        buyAmount: largestRaw.buyAmount,
        sharePct: largestRaw.buySharePct,
      }
    : null;

  const totalTrades = buyCount + sellCount;
  const totalTurnover = totalBought + totalSold;
  const netDeployed = totalBought - totalSold;

  return {
    selectedFY,
    availableFYs,
    monthlySeries,
    stockSeries,
    concentrationSlices,
    ticketSizeBuckets,
    kpis: {
      totalBought,
      totalSold,
      netDeployed,
      totalTurnover,
      buyCount,
      sellCount,
      totalTrades,
      avgTradeSize: totalTrades > 0 ? totalTurnover / totalTrades : 0,
      avgBuySize: buyCount > 0 ? totalBought / buyCount : 0,
      avgSellSize: sellCount > 0 ? totalSold / sellCount : 0,
      uniqueStocks: stockSeries.length,
      activeMonths,
      totalMonths: monthlySeries.length,
      avgMonthlyBuy:
        monthlySeries.length > 0 ? totalBought / monthlySeries.length : 0,
      sellToBuyRatioPct:
        totalBought > 0 ? (totalSold / totalBought) * 100 : 0,
      top3ConcentrationPct,
      peakBuyMonth,
      peakSellMonth,
      mostActiveStock,
      largestStock,
    },
  };
}
