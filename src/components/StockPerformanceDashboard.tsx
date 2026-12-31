"use client";

import React, { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  RotateCcw,
  Sparkles,
  TrendingUp,
  Trophy,
  X,
} from "lucide-react";
import type { StocksDBState } from "@/lib/types";
import type { SheetTransaction } from "@/lib/sheets";
import {
  buildStockPerformanceDashboard,
  type StockPerformanceRow,
  type StockYearPerformance,
} from "@/lib/stock-performance-analytics";
import { yearMonthLabel } from "@/lib/analytics";
import {
  formatAxisLKR,
  formatLKR,
  formatNum,
  formatPct,
  formatSignedLKR,
} from "@/lib/format";
import { KpiCard } from "./KpiCard";

type ChartMetric = "pct" | "gain";
type SortKey = "default" | "ticker" | "allTimePct" | "allTimeGain" | "invested" | string;
type SortDir = "asc" | "desc";

interface StockPerformanceDashboardProps {
  rawData: StocksDBState;
  transactions: SheetTransaction[];
  compact: boolean;
  connected: boolean;
}

const YEAR_BAR_COLORS = ["#20C997", "#7950F2", "#F59F00", "#15AABF"];

function formatPrice(value: number): string {
  if (!Number.isFinite(value) || value === 0) return "—";
  return value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatSignedPrice(value: number): string {
  if (!Number.isFinite(value)) return "—";
  const prefix = value > 0 ? "+" : "";
  return `${prefix}${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function StockPerformanceDashboard({
  rawData,
  transactions,
  compact,
  connected,
}: StockPerformanceDashboardProps) {
  const [chartMetric, setChartMetric] = useState<ChartMetric>("pct");
  const [sortKey, setSortKey] = useState<SortKey>("default");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [expandedTicker, setExpandedTicker] = useState<string | null>(null);
  const [priceOverrides, setPriceOverrides] = useState<Record<string, number>>({});
  const [editingTicker, setEditingTicker] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState<string>("");

  const data = useMemo(
    () => buildStockPerformanceDashboard(rawData, transactions, priceOverrides),
    [rawData, transactions, priceOverrides]
  );

  const { years, rows, yearSummaries, totals } = data;
  const overrideCount = Object.keys(priceOverrides).length;

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      if (sortDir === "desc") {
        setSortDir("asc");
      } else {
        setSortKey("default");
        setSortDir("desc");
      }
    } else {
      setSortKey(key);
      setSortDir(key === "ticker" ? "asc" : "desc");
    }
  };

  const sortedRows = useMemo(() => {
    if (sortKey === "default") return rows;
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortKey === "ticker") {
        const cmp = a.ticker.localeCompare(b.ticker);
        return sortDir === "asc" ? cmp : -cmp;
      }
      let va = 0;
      let vb = 0;
      if (sortKey === "allTimePct") {
        va = a.allTimeTotalGainPct;
        vb = b.allTimeTotalGainPct;
      } else if (sortKey === "allTimeGain") {
        va = a.allTimeTotalGain;
        vb = b.allTimeTotalGain;
      } else if (sortKey === "invested") {
        va = a.totalBoughtCost;
        vb = b.totalBoughtCost;
      } else if (sortKey.startsWith("year:")) {
        const y = sortKey.slice(5);
        va = a.byYear[y]?.boughtQty > 0 ? a.byYear[y].totalGainPct : -999999;
        vb = b.byYear[y]?.boughtQty > 0 ? b.byYear[y].totalGainPct : -999999;
      }
      return sortDir === "asc" ? va - vb : vb - va;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

  const chartData = useMemo(() => {
    return rows.map((r) => {
      const point: Record<string, string | number | null> = {
        ticker: r.ticker,
        allTime:
          chartMetric === "pct"
            ? Number(r.allTimeTotalGainPct.toFixed(2))
            : Math.round(r.allTimeTotalGain),
      };
      for (const y of years) {
        const yp = r.byYear[y];
        if (yp && yp.boughtQty > 0) {
          point[`y_${y}`] =
            chartMetric === "pct"
              ? Number(yp.totalGainPct.toFixed(2))
              : Math.round(yp.totalGain);
        } else {
          point[`y_${y}`] = null;
        }
      }
      return point;
    });
  }, [rows, years, chartMetric]);

  const startEditPrice = (row: StockPerformanceRow) => {
    setEditingTicker(row.ticker);
    setDraftPrice(row.currentPrice > 0 ? String(row.currentPrice) : "");
  };

  const commitEditPrice = (ticker: string) => {
    const parsed = Number(draftPrice.replace(/,/g, "").trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      setPriceOverrides((prev) => ({ ...prev, [ticker]: parsed }));
    }
    setEditingTicker(null);
  };

  const clearSingleOverride = (ticker: string) => {
    setPriceOverrides((prev) => {
      const next = { ...prev };
      delete next[ticker];
      return next;
    });
  };

  const SortIcon = ({ col }: { col: SortKey }) => {
    if (sortKey !== col) {
      return <ArrowUpDown className="w-3 h-3 text-[#C1C9DB]" />;
    }
    return sortDir === "desc" ? (
      <ArrowDown className="w-3 h-3 text-[#3B5BDB]" />
    ) : (
      <ArrowUp className="w-3 h-3 text-[#3B5BDB]" />
    );
  };

  if (!connected && transactions.length === 0) {
    return (
      <div className="beta-card px-6 py-14 text-center">
        <p className="text-[14px] font-semibold text-[#1A1D29]">
          Transactions sheet not connected
        </p>
        <p className="text-[12.5px] text-[#8A94A6] mt-1">
          Unable to load per-stock transactions from Google Sheets. Refresh or
          check{" "}
          <code className="font-mono text-[11.5px] text-[#3B5BDB]">
            TRANSACTIONS_SHEET_CSV_URL
          </code>
          .
        </p>
      </div>
    );
  }

  const latestTwoYears = yearSummaries.slice(-2);

  return (
    <div className="space-y-4">
      {/* Row 1: Summary KPI Cards (All-Time + Per-Year Buys + Best Performer) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label={`All-Time Growth · ${totals.trackedCount} Stocks`}
          value={formatSignedLKR(totals.allTimeTotalGain, compact)}
          deltaText={formatPct(totals.allTimeTotalGainPct)}
          deltaPositive={totals.allTimeTotalGain >= 0}
          subtitle={
            totals.totalRealizedGain !== 0
              ? `Open ${formatSignedLKR(totals.unrealizedGain, compact)} · Realized ${formatSignedLKR(totals.totalRealizedGain, compact)}`
              : `Cost ${formatLKR(totals.openCost, compact)} · Val ${formatLKR(totals.currentMarketValue, compact)}`
          }
          tone={totals.allTimeTotalGain >= 0 ? "cobalt" : "coral"}
          icon={<TrendingUp className="w-5 h-5" />}
        />

        {latestTwoYears.map((ys, idx) => (
          <KpiCard
            key={ys.year}
            label={`${ys.year} Buys → Now`}
            value={formatSignedLKR(ys.totalGain, compact)}
            deltaText={formatPct(ys.totalGainPct)}
            deltaPositive={ys.totalGain >= 0}
            subtitle={`Invested ${formatLKR(ys.boughtCost, compact)} · ${ys.stockCount} stocks · ${ys.buyCount} buys`}
            tone={
              ys.totalGain < 0
                ? "coral"
                : idx === 0
                  ? "mint"
                  : "violet"
            }
            icon={<Calendar className="w-5 h-5" />}
          />
        ))}

        <KpiCard
          label="Top Performer (All-Time)"
          value={totals.bestStock ? totals.bestStock.ticker : "—"}
          deltaText={
            totals.bestStock ? formatPct(totals.bestStock.gainPct) : undefined
          }
          deltaPositive={(totals.bestStock?.gainPct ?? 0) >= 0}
          subtitle={
            totals.bestStock
              ? `${formatSignedLKR(totals.bestStock.gain, compact)} · ${totals.positiveStocks}/${totals.trackedCount} stocks green`
              : "No active positions"
          }
          tone="amber"
          icon={<Trophy className="w-5 h-5" />}
        />
      </section>

      {/* Row 2: Grouped Comparison Chart (All-Time vs Each Year's Transactions) */}
      <section className="beta-card px-5 py-4">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-3">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
              Stock Growth Comparison — All-Time vs Per-Year Buys
            </h2>
            <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
              Compares overall return against the return on transactions bought
              within each calendar year at current market prices
              {totals.snapshotAsOf ? ` (prices as of ${totals.snapshotAsOf})` : ""}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {overrideCount > 0 && (
              <button
                type="button"
                onClick={() => setPriceOverrides({})}
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-[#FFF8E6] text-[#D97706] text-[11px] font-semibold hover:bg-[#FEF3C7] transition-colors"
                title="Reset all manual what-if prices back to snapshot prices"
              >
                <RotateCcw className="w-3 h-3" />
                Reset {overrideCount} {overrideCount === 1 ? "price" : "prices"}
              </button>
            )}

            <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5]">
              <button
                type="button"
                onClick={() => setChartMetric("pct")}
                className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-all ${
                  chartMetric === "pct"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Growth %
              </button>
              <button
                type="button"
                onClick={() => setChartMetric("gain")}
                className={`px-2.5 py-1 rounded-[6px] text-[11px] font-semibold transition-all ${
                  chartMetric === "gain"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Profit (Rs.)
              </button>
            </div>
          </div>
        </div>

        <div className="h-[270px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: 4, bottom: 4 }}
              barCategoryGap="22%"
              barGap={3}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#F0F2F7"
                vertical={false}
              />
              <XAxis
                dataKey="ticker"
                tick={{ fill: "#5A6478", fontSize: 11.5, fontWeight: 600 }}
                axisLine={{ stroke: "#ECEEF5" }}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: "#8A94A6", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                tickFormatter={(v: number) =>
                  chartMetric === "pct" ? `${v}%` : formatAxisLKR(v)
                }
                width={52}
              />
              <ReferenceLine y={0} stroke="#CBD5E1" strokeWidth={1} />
              <Tooltip
                cursor={{ fill: "rgba(59, 91, 219, 0.04)" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload || payload.length === 0) return null;
                  const row = rows.find((r) => r.ticker === label);
                  if (!row) return null;
                  return (
                    <div className="beta-tooltip px-3.5 py-2.5 text-[11.5px] min-w-[220px]">
                      <div className="flex items-center justify-between gap-3 pb-1.5 mb-1.5 border-b border-[#F0F2F7]">
                        <span className="font-bold text-[#1A1D29] text-[12.5px]">
                          {row.ticker}
                          {row.isNew && (
                            <span className="ml-1.5 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#EEF2FF] text-[#3B5BDB]">
                              New
                            </span>
                          )}
                        </span>
                        <span className="text-[#5A6478] tabular-nums">
                          Now Rs. {formatPrice(row.currentPrice)}
                        </span>
                      </div>

                      <div className="space-y-1.5 tabular-nums">
                        <div className="flex items-center justify-between gap-4">
                          <span className="flex items-center gap-1.5 text-[#5A6478]">
                            <span className="w-2 h-2 rounded-full bg-[#3B5BDB]" />
                            All-Time ({formatLKR(row.totalBoughtCost, true)})
                          </span>
                          <span
                            className={`font-semibold ${
                              row.allTimeTotalGain >= 0
                                ? "text-[#0CA678]"
                                : "text-[#E03131]"
                            }`}
                          >
                            {formatSignedLKR(row.allTimeTotalGain, compact)} (
                            {formatPct(row.allTimeTotalGainPct)})
                          </span>
                        </div>

                        {years.map((y, idx) => {
                          const yp = row.byYear[y];
                          if (!yp || yp.boughtQty <= 0) return null;
                          return (
                            <div
                              key={y}
                              className="flex items-center justify-between gap-4"
                            >
                              <span className="flex items-center gap-1.5 text-[#5A6478]">
                                <span
                                  className="w-2 h-2 rounded-full"
                                  style={{
                                    backgroundColor:
                                      YEAR_BAR_COLORS[idx % YEAR_BAR_COLORS.length],
                                  }}
                                />
                                {y} Buys ({formatLKR(yp.boughtCost, true)} @{" "}
                                {formatPrice(yp.avgBuyPrice)})
                              </span>
                              <span
                                className={`font-semibold ${
                                  yp.totalGain >= 0
                                    ? "text-[#0CA678]"
                                    : "text-[#E03131]"
                                }`}
                              >
                                {formatSignedLKR(yp.totalGain, compact)} (
                                {formatPct(yp.totalGainPct)})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }}
              />
              <Legend
                iconType="circle"
                iconSize={8}
                wrapperStyle={{ fontSize: "11.5px", paddingTop: "6px" }}
              />
              <Bar
                dataKey="allTime"
                name="All-Time"
                fill="#3B5BDB"
                radius={[4, 4, 0, 0]}
                maxBarSize={22}
              />
              {years.map((y, idx) => (
                <Bar
                  key={y}
                  dataKey={`y_${y}`}
                  name={`${y} Buys`}
                  fill={YEAR_BAR_COLORS[idx % YEAR_BAR_COLORS.length]}
                  radius={[4, 4, 0, 0]}
                  maxBarSize={22}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Row 3: Per-Stock Growth & Per-Year Cohort Table */}
      <section className="beta-card overflow-hidden">
        <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
              Per-Stock Growth Breakdown
            </h2>
            <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
              Click any stock row to inspect individual transactions · Click any
              current price to test a live/what-if price
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px] text-[#8A94A6]">
            <span className="inline-flex items-center gap-1 rounded-md bg-[#F6F7FB] px-2 py-1 font-medium text-[#5A6478] tabular-nums">
              {rows.length} tracked stocks
            </span>
            <span className="hidden sm:inline-flex items-center gap-1 rounded-md bg-[#EEF2FF] px-2 py-1 font-medium text-[#3B5BDB]">
              <Sparkles className="w-3 h-3" />
              FIFO lot tracking
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-[#FAFBFD] border-b border-[#F0F2F7]">
              <tr className="text-[11px] font-semibold text-[#8A94A6]">
                <th className="py-2.5 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleSort("ticker")}
                    className={`inline-flex items-center gap-1 hover:text-[#1A1D29] ${
                      sortKey === "ticker" ? "text-[#3B5BDB]" : ""
                    }`}
                  >
                    Stock
                    <SortIcon col="ticker" />
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  Current Price
                </th>
                <th className="py-2.5 px-3 text-right whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => handleSort("allTimePct")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] ${
                      sortKey === "allTimePct" ? "text-[#3B5BDB]" : ""
                    }`}
                  >
                    All-Time Growth
                    <SortIcon col="allTimePct" />
                  </button>
                </th>
                {years.map((y) => (
                  <th
                    key={y}
                    className="py-2.5 px-3 text-right whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort(`year:${y}`)}
                      className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] ${
                        sortKey === `year:${y}` ? "text-[#3B5BDB]" : ""
                      }`}
                    >
                      {y} Buys Growth
                      <SortIcon col={`year:${y}`} />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-[#F0F2F7]">
              {sortedRows.map((row) => {
                const isExpanded = expandedTicker === row.ticker;
                const isEditing = editingTicker === row.ticker;

                return (
                  <React.Fragment key={row.ticker}>
                    <tr
                      onClick={() =>
                        setExpandedTicker(isExpanded ? null : row.ticker)
                      }
                      className={`cursor-pointer transition-colors ${
                        isExpanded ? "bg-[#F8FAFF]" : "hover:bg-[#F9FAFD]"
                      }`}
                    >
                      {/* Stock Identity */}
                      <td className="py-3.5 pl-5 pr-3 align-top">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 text-[#8A94A6]">
                            {isExpanded ? (
                              <ChevronDown className="w-3.5 h-3.5 text-[#3B5BDB]" />
                            ) : (
                              <ChevronRight className="w-3.5 h-3.5" />
                            )}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="text-[13px] font-bold text-[#1A1D29]">
                                {row.ticker}
                              </span>
                              {row.isNew && (
                                <span className="rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-wide bg-[#EEF2FF] text-[#3B5BDB]">
                                  New
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-[#8A94A6] mt-0.5 tabular-nums whitespace-nowrap">
                              {formatNum(row.heldQty)} sh held · {row.buyCount}{" "}
                              {row.buyCount === 1 ? "buy" : "buys"}
                              {row.sellCount > 0
                                ? ` · ${row.sellCount} sell`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Current Price (inline editable what-if override) */}
                      <td
                        className="py-3.5 px-3 text-right align-top whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {isEditing ? (
                          <div className="inline-flex items-center justify-end gap-1">
                            <input
                              type="number"
                              step="0.05"
                              min="0"
                              autoFocus
                              value={draftPrice}
                              onChange={(e) => setDraftPrice(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitEditPrice(row.ticker);
                                if (e.key === "Escape") setEditingTicker(null);
                              }}
                              className="w-20 h-7 px-2 text-right text-[12px] font-semibold tabular-nums rounded-[6px] border border-[#3B5BDB] bg-white text-[#1A1D29] outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => commitEditPrice(row.ticker)}
                              className="h-7 w-7 rounded-[6px] bg-[#3B5BDB] text-white flex items-center justify-center hover:bg-[#364FC7]"
                              title="Apply price"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingTicker(null)}
                              className="h-7 w-7 rounded-[6px] border border-[#ECEEF5] bg-white text-[#8A94A6] flex items-center justify-center hover:text-[#1A1D29]"
                              title="Cancel"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div>
                            <div className="inline-flex items-center justify-end gap-1.5 group">
                              <button
                                type="button"
                                onClick={() => startEditPrice(row)}
                                className="inline-flex items-center gap-1 text-[13px] font-bold text-[#1A1D29] hover:text-[#3B5BDB] tabular-nums transition-colors"
                                title="Click to test a live or custom price"
                              >
                                Rs. {formatPrice(row.currentPrice)}
                                <Pencil className="w-3 h-3 text-[#C1C9DB] group-hover:text-[#3B5BDB]" />
                              </button>
                              {row.priceSource === "manual" && (
                                <button
                                  type="button"
                                  onClick={() => clearSingleOverride(row.ticker)}
                                  className="text-[#D97706] hover:text-[#B45309]"
                                  title="Reset to default price"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                            <p className="text-[10.5px] text-[#8A94A6] mt-0.5">
                              {row.priceSource === "manual" ? (
                                <span className="text-[#D97706] font-medium">
                                  Custom price
                                </span>
                              ) : row.priceSource === "snapshot" ? (
                                `Snap · ${row.priceAsOf}`
                              ) : row.priceSource === "last_tx" ? (
                                `Last tx · ${row.priceAsOf}`
                              ) : (
                                "No price"
                              )}
                            </p>
                          </div>
                        )}
                      </td>

                      {/* All-Time Growth Cell */}
                      <td className="py-3.5 px-3 text-right align-top whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <span
                            className={`text-[13px] font-bold tabular-nums ${
                              row.allTimeTotalGain >= 0
                                ? "text-[#0CA678]"
                                : "text-[#E03131]"
                            }`}
                          >
                            {formatSignedLKR(row.allTimeTotalGain, compact)}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
                              row.allTimeTotalGain >= 0
                                ? "bg-[#E6FCF5] text-[#0CA678]"
                                : "bg-[#FFEAEA] text-[#E03131]"
                            }`}
                          >
                            {formatPct(row.allTimeTotalGainPct)}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#5A6478] mt-0.5 tabular-nums">
                          {formatLKR(row.totalBoughtCost, compact)} · Avg{" "}
                          <span className="font-medium text-[#1A1D29]">
                            {formatPrice(row.allTimeAvgBuyPrice)}
                          </span>
                        </p>
                        <p className="text-[10.5px] text-[#8A94A6] mt-0.5 tabular-nums">
                          {row.totalRealizedGain !== 0 ? (
                            <>
                              Open {formatSignedLKR(row.unrealizedGain, compact)} ·
                              Realized{" "}
                              {formatSignedLKR(row.totalRealizedGain, compact)}
                            </>
                          ) : (
                            <>
                              {formatSignedPrice(row.openPriceDelta)} /sh vs avg
                            </>
                          )}
                        </p>
                      </td>

                      {/* Dynamic Per-Year Cells */}
                      {years.map((y) => {
                        const yp = row.byYear[y];
                        return (
                          <td
                            key={y}
                            className="py-3.5 px-3 text-right align-top whitespace-nowrap"
                          >
                            <YearCohortCell yp={yp} compact={compact} />
                          </td>
                        );
                      })}
                    </tr>

                    {/* Expandable Transaction-Level Detail Drawer */}
                    {isExpanded && (
                      <tr className="bg-[#FAFBFD]">
                        <td
                          colSpan={3 + years.length}
                          className="px-5 py-3.5 border-t border-[#ECEEF5]"
                        >
                          <StockTransactionDrawer
                            row={row}
                            years={years}
                            compact={compact}
                          />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>

            {/* Totals Footer */}
            <tfoot className="bg-[#F6F7FB] border-t-2 border-[#ECEEF5]">
              <tr className="text-[12px] font-bold text-[#1A1D29]">
                <td className="py-3 pl-5 pr-3">
                  Total ({rows.length} Stocks)
                </td>
                <td className="py-3 px-3 text-right text-[11px] font-medium text-[#8A94A6] tabular-nums">
                  Mkt {formatLKR(totals.currentMarketValue, compact)}
                </td>
                <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums">
                  <div className="flex items-center justify-end gap-1.5">
                    <span
                      className={
                        totals.allTimeTotalGain >= 0
                          ? "text-[#0CA678]"
                          : "text-[#E03131]"
                      }
                    >
                      {formatSignedLKR(totals.allTimeTotalGain, compact)}
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${
                        totals.allTimeTotalGain >= 0
                          ? "bg-[#E6FCF5] text-[#0CA678]"
                          : "bg-[#FFEAEA] text-[#E03131]"
                      }`}
                    >
                      {formatPct(totals.allTimeTotalGainPct)}
                    </span>
                  </div>
                  <p className="text-[10.5px] font-medium text-[#8A94A6] mt-0.5">
                    Invested {formatLKR(totals.totalBoughtCost, compact)}
                  </p>
                </td>
                {yearSummaries.map((ys) => (
                  <td
                    key={ys.year}
                    className="py-3 px-3 text-right whitespace-nowrap tabular-nums"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span
                        className={
                          ys.totalGain >= 0
                            ? "text-[#0CA678]"
                            : "text-[#E03131]"
                        }
                      >
                        {formatSignedLKR(ys.totalGain, compact)}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold ${
                          ys.totalGain >= 0
                            ? "bg-[#E6FCF5] text-[#0CA678]"
                            : "bg-[#FFEAEA] text-[#E03131]"
                        }`}
                      >
                        {formatPct(ys.totalGainPct)}
                      </span>
                    </div>
                    <p className="text-[10.5px] font-medium text-[#8A94A6] mt-0.5">
                      Invested {formatLKR(ys.boughtCost, compact)}
                    </p>
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}

function YearCohortCell({
  yp,
  compact,
}: {
  yp: StockYearPerformance | undefined;
  compact: boolean;
}) {
  if (!yp || yp.boughtQty <= 0) {
    return (
      <div className="text-[11.5px] text-[#C1C9DB] font-medium py-1">—</div>
    );
  }

  const positive = yp.totalGain >= 0;

  return (
    <div>
      <div className="flex items-center justify-end gap-1.5">
        <span
          className={`text-[12.5px] font-bold tabular-nums ${
            positive ? "text-[#0CA678]" : "text-[#E03131]"
          }`}
        >
          {formatSignedLKR(yp.totalGain, compact)}
        </span>
        <span
          className={`rounded-md px-1.5 py-0.5 text-[10.5px] font-semibold tabular-nums ${
            positive
              ? "bg-[#E6FCF5] text-[#0CA678]"
              : "bg-[#FFEAEA] text-[#E03131]"
          }`}
        >
          {formatPct(yp.totalGainPct)}
        </span>
      </div>

      <p className="text-[11px] text-[#5A6478] mt-0.5 tabular-nums">
        {formatLKR(yp.boughtCost, compact)} · Avg{" "}
        <span className="font-medium text-[#1A1D29]">
          {formatPrice(yp.avgBuyPrice)}
        </span>
      </p>

      <p className="text-[10.5px] text-[#8A94A6] mt-0.5 tabular-nums">
        {yp.status === "realized" && yp.avgExitPrice !== null ? (
          <span className="text-[#6741D9] font-medium">
            Sold @ {formatPrice(yp.avgExitPrice)} ({formatSignedPrice(yp.priceDeltaPerShare)}/sh)
          </span>
        ) : (
          <>
            {formatSignedPrice(yp.priceDeltaPerShare)} /sh ·{" "}
            {formatNum(yp.boughtQty)} sh
          </>
        )}
      </p>

      {yp.withinYearGainPct !== null &&
        yp.yearEndPrice !== null &&
        yp.status !== "realized" && (
          <p className="text-[10px] text-[#8A94A6] mt-0.5 tabular-nums">
            In-year ({yp.yearEndLabel}):{" "}
            <span
              className={
                yp.withinYearGainPct >= 0
                  ? "text-[#0CA678] font-medium"
                  : "text-[#E03131] font-medium"
              }
            >
              {formatPct(yp.withinYearGainPct)}
            </span>
          </p>
        )}
    </div>
  );
}

function StockTransactionDrawer({
  row,
  years,
  compact,
}: {
  row: StockPerformanceRow;
  years: string[];
  compact: boolean;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="text-[12px] font-semibold text-[#1A1D29]">
          {row.ticker} — Transaction-Level Performance ({row.transactions.length}{" "}
          {row.transactions.length === 1 ? "trade" : "trades"})
        </div>
        <div className="flex items-center gap-3 text-[11px] text-[#5A6478] tabular-nums">
          <span>
            Open Position:{" "}
            <strong className="text-[#1A1D29]">
              {formatNum(row.heldQty)} sh
            </strong>{" "}
            @ Avg{" "}
            <strong className="text-[#1A1D29]">
              Rs. {formatPrice(row.openAvgPrice)}
            </strong>
          </span>
          <span>
            Market Value:{" "}
            <strong className="text-[#1A1D29]">
              {formatLKR(row.currentMarketValue, compact)}
            </strong>
          </span>
          {row.totalDividends > 0 && (
            <span>
              Dividends:{" "}
              <strong className="text-[#6741D9]">
                {formatLKR(row.totalDividends, compact)}
              </strong>
            </span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {years.map((y) => {
          const txsInYear = row.transactions.filter((t) => t.year === y);
          const yp = row.byYear[y];
          if (txsInYear.length === 0) return null;

          return (
            <div
              key={y}
              className="rounded-[9px] border border-[#ECEEF5] bg-white overflow-hidden"
            >
              <div className="px-3.5 py-2 bg-[#F6F7FB] border-b border-[#ECEEF5] flex items-center justify-between text-[11.5px]">
                <span className="font-bold text-[#1A1D29]">
                  {y} Transactions ({txsInYear.length})
                </span>
                {yp && yp.boughtQty > 0 && (
                  <span className="tabular-nums text-[#5A6478]">
                    Invested {formatLKR(yp.boughtCost, compact)} · Avg{" "}
                    {formatPrice(yp.avgBuyPrice)} ·{" "}
                    <strong
                      className={
                        yp.totalGain >= 0
                          ? "text-[#0CA678]"
                          : "text-[#E03131]"
                      }
                    >
                      {formatSignedLKR(yp.totalGain, compact)} (
                      {formatPct(yp.totalGainPct)})
                    </strong>
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="text-[#8A94A6] border-b border-[#F0F2F7]">
                      <th className="py-1.5 pl-3.5 pr-2 font-medium">Month</th>
                      <th className="py-1.5 px-2 font-medium">Side</th>
                      <th className="py-1.5 px-2 text-right font-medium">Qty</th>
                      <th className="py-1.5 px-2 text-right font-medium">
                        Cost/sh
                      </th>
                      <th className="py-1.5 px-2 text-right font-medium">
                        Amount
                      </th>
                      <th className="py-1.5 pl-2 pr-3.5 text-right font-medium">
                        Gain @ Now
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F6F7FB] tabular-nums">
                    {txsInYear.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-1.5 pl-3.5 pr-2 text-[#5A6478]">
                          {yearMonthLabel(tx.yearMonth)}
                        </td>
                        <td className="py-1.5 px-2">
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                              tx.type === "BUY"
                                ? "bg-[#E6FCF5] text-[#0CA678]"
                                : "bg-[#F3F0FF] text-[#6741D9]"
                            }`}
                          >
                            {tx.type}
                          </span>
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#1A1D29]">
                          {formatNum(tx.quantity)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#5A6478]">
                          {formatPrice(tx.effectivePrice)}
                        </td>
                        <td className="py-1.5 px-2 text-right text-[#1A1D29] font-medium">
                          {formatLKR(tx.amount, compact)}
                        </td>
                        <td className="py-1.5 pl-2 pr-3.5 text-right">
                          <span
                            className={`font-semibold ${
                              tx.gain >= 0 ? "text-[#0CA678]" : "text-[#E03131]"
                            }`}
                          >
                            {formatSignedLKR(tx.gain, compact)} (
                            {formatPct(tx.gainPct)})
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
