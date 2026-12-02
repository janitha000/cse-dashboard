"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Scale,
} from "lucide-react";
import type { SheetTransaction } from "@/lib/sheets";
import {
  buildTransactionDashboard,
  type StockTransactionSummary,
} from "@/lib/transaction-analytics";
import { formatAxisLKR, formatLKR, formatSignedLKR } from "@/lib/format";
import { KpiCard } from "./KpiCard";

type MonthlyChartMode = "flow" | "cumulative" | "count";
type MixChartMode = "stocks" | "split";
type StockChartMode = "buysell" | "net" | "orders";
type StockFilter = "top10" | "both" | "all";
type InsightChartMode = "conviction" | "tickets";

interface TransactionsDashboardProps {
  transactions: SheetTransaction[];
  months: string[];
  selectedFY: string;
  compact: boolean;
  connected: boolean;
}

const STATUS_COLORS: Record<StockTransactionSummary["status"], string> = {
  accumulating: "#20C997",
  active: "#3B5BDB",
  exited: "#FA5252",
};

export function TransactionsDashboard({
  transactions,
  months,
  selectedFY,
  compact,
  connected,
}: TransactionsDashboardProps) {
  const [monthlyMode, setMonthlyMode] = useState<MonthlyChartMode>("flow");
  const [mixMode, setMixMode] = useState<MixChartMode>("stocks");
  const [stockMode, setStockMode] = useState<StockChartMode>("buysell");
  const [stockFilter, setStockFilter] = useState<StockFilter>("top10");
  const [insightMode, setInsightMode] = useState<InsightChartMode>("conviction");

  const data = useMemo(
    () => buildTransactionDashboard(transactions, months, selectedFY),
    [transactions, months, selectedFY]
  );

  const { kpis, monthlySeries, stockSeries, concentrationSlices, ticketSizeBuckets } =
    data;

  const visibleStocks = useMemo(() => {
    const base =
      stockFilter === "both"
        ? stockSeries.filter((s) => s.buyCount > 0 && s.sellCount > 0)
        : stockSeries;

    const sorted = [...base].sort((a, b) => {
      if (stockMode === "net") return Math.abs(b.netDeployed) - Math.abs(a.netDeployed);
      if (stockMode === "orders") return b.totalCount - a.totalCount || b.totalTurnover - a.totalTurnover;
      return b.totalTurnover - a.totalTurnover;
    });

    return stockFilter === "top10" ? sorted.slice(0, 10) : sorted;
  }, [stockSeries, stockFilter, stockMode]);

  const buySellPieData = useMemo(
    () => [
      {
        name: "Total Bought",
        value: Math.max(0, kpis.totalBought),
        count: kpis.buyCount,
        color: "#20C997",
      },
      {
        name: "Total Sold",
        value: Math.max(0, kpis.totalSold),
        count: kpis.sellCount,
        color: "#FA5252",
      },
    ],
    [kpis.totalBought, kpis.totalSold, kpis.buyCount, kpis.sellCount]
  );

  if (!connected && transactions.length === 0) {
    return (
      <div className="beta-card px-6 py-14 text-center">
        <p className="text-[14px] font-semibold text-[#1A1D29]">
          Google Sheets Transactions not connected
        </p>
        <p className="text-[12.5px] text-[#8A94A6] mt-1">
          Unable to load rows from the Transactions sheet. Try refreshing or check{" "}
          <code className="font-mono text-[11.5px] text-[#3B5BDB]">
            TRANSACTIONS_SHEET_CSV_URL
          </code>
          .
        </p>
      </div>
    );
  }

  const stockChartHeight = Math.max(275, visibleStocks.length * 34);

  return (
    <div className="space-y-4">
      {/* Row 1: 4 Slim KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Bought"
          value={formatLKR(kpis.totalBought, compact)}
          deltaText={`${kpis.buyCount} buys`}
          deltaPositive={true}
          subtitle={`Avg ${formatLKR(kpis.avgBuySize, compact)}/buy · ${kpis.uniqueStocks} stocks`}
          tone="mint"
          icon={<ArrowDownLeft className="w-5 h-5" />}
        />

        <KpiCard
          label="Total Sold"
          value={formatLKR(kpis.totalSold, compact)}
          deltaText={`${kpis.sellCount} sells`}
          deltaPositive={false}
          subtitle={
            kpis.sellCount > 0
              ? `Sell/Buy ${kpis.sellToBuyRatioPct.toFixed(1)}% · Avg ${formatLKR(kpis.avgSellSize, compact)}`
              : "No exits recorded in this period"
          }
          tone="coral"
          icon={<ArrowUpRight className="w-5 h-5" />}
        />

        <KpiCard
          label="Net Capital Deployed"
          value={formatSignedLKR(kpis.netDeployed, compact)}
          deltaText={`${kpis.activeMonths}/${kpis.totalMonths} mos`}
          deltaPositive={kpis.netDeployed >= 0}
          subtitle={`Avg buy ${formatLKR(kpis.avgMonthlyBuy, compact)}/mo · Top 3 ${kpis.top3ConcentrationPct.toFixed(0)}%`}
          tone="cobalt"
          icon={<Scale className="w-5 h-5" />}
        />

        <KpiCard
          label="Trade Activity"
          value={`${kpis.totalTrades} orders`}
          deltaText={`Avg ${formatLKR(kpis.avgTradeSize, true)}`}
          deltaPositive={true}
          subtitle={
            kpis.mostActiveStock
              ? `Most active: ${kpis.mostActiveStock.ticker} (${kpis.mostActiveStock.count} orders)`
              : "No trades in selected period"
          }
          tone="violet"
          icon={<Activity className="w-5 h-5" />}
        />
      </section>

      {/* Row 2: 8-col Monthly Buy/Sell Flow + 4-col Allocation/Split Donut */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Monthly Buy vs Sell Flow */}
        <div className="lg:col-span-8 beta-card flex flex-col justify-between">
          <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
                Monthly Buy vs. Sell Flow
              </h2>
              <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                {monthlyMode === "flow"
                  ? "Monthly buy deployment & sell exits with net capital flow line"
                  : monthlyMode === "cumulative"
                    ? "Cumulative capital deployed, exited, and net invested over time"
                    : "Monthly execution cadence split by buy and sell orders"}
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5] self-start sm:self-auto">
              {(
                [
                  { id: "flow", label: "Buy / Sell" },
                  { id: "cumulative", label: "Cumulative" },
                  { id: "count", label: "Order Count" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMonthlyMode(tab.id)}
                  className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
                    monthlyMode === tab.id
                      ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 pt-4 pb-2 h-[275px] w-full">
            {monthlySeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#8A94A6]">
                No transactions recorded for this period.
              </div>
            ) : monthlyMode === "flow" ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlySeries}
                  margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#F0F2F7"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    tickFormatter={formatAxisLKR}
                  />
                  <ReferenceLine y={0} stroke="#DCE1EC" strokeDasharray="3 3" />
                  <Tooltip
                    cursor={{ fill: "#F6F7FB" }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                          <p className="text-[11px] font-medium text-[#8A94A6]">
                            {label}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#0CA678] font-medium">
                              Buy ({row.buyCount})
                            </span>
                            <span className="font-semibold tabular-nums text-[#1A1D29]">
                              {formatLKR(row.buyAmount, compact)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#E03131] font-medium">
                              Sell ({row.sellCount})
                            </span>
                            <span className="font-semibold tabular-nums text-[#1A1D29]">
                              {formatLKR(row.sellAmount, compact)}
                            </span>
                          </div>
                          <div className="pt-1 border-t border-[#F0F2F7] flex items-center justify-between gap-4">
                            <span className="text-[#3B5BDB] font-medium">
                              Net Flow
                            </span>
                            <span className="font-bold tabular-nums text-[#1A1D29]">
                              {formatSignedLKR(row.netFlow, compact)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="buyAmount"
                    fill="#20C997"
                    barSize={16}
                    radius={[5, 5, 0, 0]}
                  />
                  <Bar
                    dataKey="sellAmount"
                    fill="#FA5252"
                    barSize={16}
                    radius={[5, 5, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="netFlow"
                    stroke="#3B5BDB"
                    strokeWidth={2.25}
                    dot={{ r: 3, fill: "#3B5BDB" }}
                    activeDot={{
                      r: 5,
                      fill: "#3B5BDB",
                      stroke: "#EEF2FF",
                      strokeWidth: 4,
                    }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : monthlyMode === "cumulative" ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlySeries}
                  margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="txCumNetGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B5BDB" stopOpacity={0.2} />
                      <stop offset="100%" stopColor="#3B5BDB" stopOpacity={0.01} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="#F0F2F7"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    tickFormatter={formatAxisLKR}
                  />
                  <Tooltip
                    cursor={{ stroke: "#3B5BDB", strokeWidth: 1, strokeDasharray: "3 3" }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                          <p className="text-[11px] font-medium text-[#8A94A6]">
                            Through {label}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#0CA678] font-medium">
                              Cum. Buy
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatLKR(row.cumulativeBuy, compact)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#E03131] font-medium">
                              Cum. Sell
                            </span>
                            <span className="font-semibold tabular-nums">
                              {formatLKR(row.cumulativeSell, compact)}
                            </span>
                          </div>
                          <div className="pt-1 border-t border-[#F0F2F7] flex items-center justify-between gap-4">
                            <span className="text-[#3B5BDB] font-medium">
                              Cum. Net
                            </span>
                            <span className="font-bold tabular-nums">
                              {formatSignedLKR(row.cumulativeNet, compact)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="cumulativeNet"
                    stroke="#3B5BDB"
                    strokeWidth={2.5}
                    fill="url(#txCumNetGrad)"
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeBuy"
                    stroke="#20C997"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeSell"
                    stroke="#FA5252"
                    strokeWidth={2}
                    strokeDasharray="4 4"
                    dot={false}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlySeries}
                  margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  barSize={22}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#F0F2F7"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    dy={8}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "#F6F7FB" }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const row = payload[0].payload;
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                          <p className="text-[11px] font-medium text-[#8A94A6]">
                            {label}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#0CA678] font-medium">
                              Buy Orders
                            </span>
                            <span className="font-semibold tabular-nums">
                              {row.buyCount}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#E03131] font-medium">
                              Sell Orders
                            </span>
                            <span className="font-semibold tabular-nums">
                              {row.sellCount}
                            </span>
                          </div>
                          <div className="pt-1 border-t border-[#F0F2F7] flex items-center justify-between gap-4">
                            <span className="text-[#5A6478] font-medium">
                              Total
                            </span>
                            <span className="font-bold tabular-nums">
                              {row.totalCount} orders
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="buyCount"
                    stackId="orders"
                    fill="#20C997"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="sellCount"
                    stackId="orders"
                    fill="#FA5252"
                    radius={[5, 5, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Hairline-divided summary footer */}
          <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-[#F0F2F7] divide-y sm:divide-y-0 sm:divide-x divide-[#F0F2F7]">
            <div className="px-4 py-3">
              <p className="text-[11px] text-[#8A94A6]">Peak Buy Month</p>
              <p className="text-[13px] font-semibold text-[#0CA678] mt-0.5 tabular-nums truncate">
                {kpis.peakBuyMonth
                  ? `${kpis.peakBuyMonth.label} · ${formatLKR(kpis.peakBuyMonth.amount, true)}`
                  : "—"}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] text-[#8A94A6]">Peak Sell Month</p>
              <p className="text-[13px] font-semibold text-[#E03131] mt-0.5 tabular-nums truncate">
                {kpis.peakSellMonth
                  ? `${kpis.peakSellMonth.label} · ${formatLKR(kpis.peakSellMonth.amount, true)}`
                  : "—"}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] text-[#8A94A6]">Avg Monthly Buy</p>
              <p className="text-[13px] font-semibold text-[#1A1D29] mt-0.5 tabular-nums">
                {formatLKR(kpis.avgMonthlyBuy, compact)}
              </p>
            </div>
            <div className="px-4 py-3">
              <p className="text-[11px] text-[#8A94A6]">Period Net Flow</p>
              <p className="text-[13px] font-semibold text-[#3B5BDB] mt-0.5 tabular-nums">
                {formatSignedLKR(kpis.netDeployed, compact)}
              </p>
            </div>
          </div>
        </div>

        {/* Capital Allocation / Buy-Sell Mix Donut */}
        <div className="lg:col-span-4 beta-card flex flex-col justify-between">
          <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
                {mixMode === "stocks" ? "Buy Concentration" : "Buy vs. Sell Mix"}
              </h2>
              <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                {mixMode === "stocks"
                  ? "Share of total buy capital by stock"
                  : "Capital inflow vs. exit volume ratio"}
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5] text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => setMixMode("stocks")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  mixMode === "stocks"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Stocks
              </button>
              <button
                type="button"
                onClick={() => setMixMode("split")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  mixMode === "split"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Split
              </button>
            </div>
          </div>

          <div className="px-5 pt-3 pb-2 flex items-center justify-center relative h-[195px]">
            {mixMode === "stocks" ? (
              concentrationSlices.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={concentrationSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={78}
                        paddingAngle={3}
                        cornerRadius={6}
                        stroke="none"
                      >
                        {concentrationSlices.map((slice, idx) => (
                          <Cell key={idx} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload;
                          return (
                            <div className="beta-tooltip px-3 py-2 text-[12px]">
                              <p className="font-semibold text-[#1A1D29]">
                                {item.name}
                              </p>
                              <p className="text-[#3B5BDB] font-bold tabular-nums">
                                {formatLKR(item.value, compact)} (
                                {item.sharePct.toFixed(1)}%)
                              </p>
                              <p className="text-[11px] text-[#8A94A6]">
                                {item.count} buy{" "}
                                {item.count === 1 ? "order" : "orders"}
                              </p>
                            </div>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                    <span className="text-[10.5px] font-medium text-[#8A94A6]">
                      Top 3 Share
                    </span>
                    <span className="text-[18px] font-bold text-[#1A1D29] tabular-nums mt-0.5">
                      {kpis.top3ConcentrationPct.toFixed(0)}%
                    </span>
                    <span className="text-[10px] text-[#8A94A6]">
                      {kpis.uniqueStocks} stocks
                    </span>
                  </div>
                </>
              ) : (
                <p className="text-[12.5px] text-[#8A94A6]">No buy volume yet</p>
              )
            ) : kpis.totalTurnover > 0 ? (
              <>
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={buySellPieData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={56}
                      outerRadius={78}
                      paddingAngle={4}
                      cornerRadius={8}
                      stroke="none"
                    >
                      {buySellPieData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0].payload;
                        const pct =
                          kpis.totalTurnover > 0
                            ? (item.value / kpis.totalTurnover) * 100
                            : 0;
                        return (
                          <div className="beta-tooltip px-3 py-2 text-[12px]">
                            <p className="text-[11px] text-[#8A94A6]">
                              {item.name}
                            </p>
                            <p className="font-bold text-[#1A1D29] tabular-nums">
                              {formatLKR(item.value, compact)} ({pct.toFixed(1)}%)
                            </p>
                            <p className="text-[11px] text-[#8A94A6]">
                              {item.count} orders
                            </p>
                          </div>
                        );
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-[10.5px] font-medium text-[#8A94A6]">
                    Net Flow
                  </span>
                  <span className="text-[16px] font-bold text-[#1A1D29] tabular-nums mt-0.5">
                    {formatLKR(kpis.netDeployed, true)}
                  </span>
                </div>
              </>
            ) : (
              <p className="text-[12.5px] text-[#8A94A6]">No volume recorded</p>
            )}
          </div>

          {/* Clean Visual Legend Footer */}
          {mixMode === "stocks" ? (
            <div className="px-5 py-3 border-t border-[#F0F2F7] grid grid-cols-2 gap-x-4 gap-y-1.5">
              {concentrationSlices.map((slice) => (
                <div
                  key={slice.name}
                  className="flex items-center justify-between text-[11.5px] min-w-0"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: slice.color }}
                    />
                    <span className="font-medium text-[#1A1D29] truncate">
                      {slice.name}
                    </span>
                  </div>
                  <span className="text-[#5A6478] font-semibold tabular-nums ml-1">
                    {slice.sharePct.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 border-t border-[#F0F2F7] divide-x divide-[#F0F2F7]">
              <div className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#20C997]" />
                  <span className="text-[11px] text-[#8A94A6]">Buy Volume</span>
                </div>
                <p className="text-[13px] font-bold text-[#1A1D29] mt-0.5 tabular-nums">
                  {formatLKR(kpis.totalBought, compact)}
                </p>
                <p className="text-[10.5px] text-[#8A94A6] tabular-nums">
                  {kpis.buyCount} orders (
                  {kpis.totalTrades > 0
                    ? Math.round((kpis.buyCount / kpis.totalTrades) * 100)
                    : 0}
                  %)
                </p>
              </div>
              <div className="px-4 py-3">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#FA5252]" />
                  <span className="text-[11px] text-[#8A94A6]">Sell Volume</span>
                </div>
                <p className="text-[13px] font-bold text-[#1A1D29] mt-0.5 tabular-nums">
                  {formatLKR(kpis.totalSold, compact)}
                </p>
                <p className="text-[10.5px] text-[#8A94A6] tabular-nums">
                  {kpis.sellCount} orders (
                  {kpis.totalTrades > 0
                    ? Math.round((kpis.sellCount / kpis.totalTrades) * 100)
                    : 0}
                  %)
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Row 3: 7-col Per-Stock Buy vs Sell Bar Chart + 5-col Conviction Map / Ticket Size */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Per-Stock Buy vs Sell Breakdown */}
        <div className="lg:col-span-7 beta-card flex flex-col justify-between">
          <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
                Per-Stock Buy &amp; Sell Breakdown
              </h2>
              <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                {stockMode === "buysell"
                  ? "Total bought vs. sold per ticker"
                  : stockMode === "net"
                    ? "Net capital deployed per ticker (buys minus sells)"
                    : "Buy and sell order count per ticker"}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5] text-[11px]">
                {(
                  [
                    { id: "top10", label: "Top 10" },
                    { id: "both", label: "Bought & Sold" },
                    { id: "all", label: `All (${stockSeries.length})` },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setStockFilter(f.id)}
                    className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                      stockFilter === f.id
                        ? "bg-white text-[#1A1D29] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5] text-[11px]">
                {(
                  [
                    { id: "buysell", label: "Buy / Sell" },
                    { id: "net", label: "Net" },
                    { id: "orders", label: "Orders" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setStockMode(m.id)}
                    className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                      stockMode === m.id
                        ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-4 py-3 max-h-[370px] overflow-y-auto">
            {visibleStocks.length === 0 ? (
              <div className="h-[275px] flex items-center justify-center text-[13px] text-[#8A94A6]">
                No stocks match this filter in the selected period.
              </div>
            ) : (
              <div style={{ height: stockChartHeight, width: "100%" }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={visibleStocks}
                    layout="vertical"
                    margin={{ top: 4, right: 16, left: 6, bottom: 4 }}
                    barGap={2}
                  >
                    <CartesianGrid
                      horizontal={false}
                      stroke="#F0F2F7"
                      strokeDasharray="3 3"
                    />
                    <XAxis
                      type="number"
                      axisLine={false}
                      tickLine={false}
                      allowDecimals={stockMode !== "orders"}
                      tick={{ fill: "#8A94A6", fontSize: 11 }}
                      tickFormatter={(v) =>
                        stockMode === "orders" ? `${v}` : formatAxisLKR(v)
                      }
                    />
                    <YAxis
                      type="category"
                      dataKey="ticker"
                      width={56}
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#1A1D29", fontSize: 11.5, fontWeight: 600 }}
                    />
                    {stockMode === "net" && (
                      <ReferenceLine x={0} stroke="#DCE1EC" strokeDasharray="3 3" />
                    )}
                    <Tooltip
                      cursor={{ fill: "#F6F7FB" }}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const s: StockTransactionSummary = payload[0].payload;
                        return (
                          <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1 min-w-[195px]">
                            <p className="font-bold text-[#1A1D29]">{s.ticker}</p>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[#0CA678] font-medium">
                                Bought ({s.buyCount})
                              </span>
                              <span className="font-semibold tabular-nums">
                                {formatLKR(s.buyAmount, compact)}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                              <span className="text-[#E03131] font-medium">
                                Sold ({s.sellCount})
                              </span>
                              <span className="font-semibold tabular-nums">
                                {formatLKR(s.sellAmount, compact)}
                              </span>
                            </div>
                            <div className="pt-1 border-t border-[#F0F2F7] flex items-center justify-between gap-4">
                              <span className="text-[#3B5BDB] font-medium">
                                Net Deployed
                              </span>
                              <span className="font-bold tabular-nums">
                                {formatSignedLKR(s.netDeployed, compact)}
                              </span>
                            </div>
                            {(s.avgBuyPrice > 0 || s.avgSellPrice > 0) && (
                              <div className="pt-1 border-t border-[#F0F2F7] text-[11px] text-[#8A94A6] space-y-0.5 tabular-nums">
                                {s.avgBuyPrice > 0 && (
                                  <div className="flex justify-between gap-3">
                                    <span>Avg Buy Px</span>
                                    <span>Rs. {s.avgBuyPrice.toFixed(2)}</span>
                                  </div>
                                )}
                                {s.avgSellPrice > 0 && (
                                  <div className="flex justify-between gap-3">
                                    <span>Avg Sell Px</span>
                                    <span>Rs. {s.avgSellPrice.toFixed(2)}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />

                    {stockMode === "buysell" ? (
                      <>
                        <Bar
                          dataKey="buyAmount"
                          fill="#20C997"
                          barSize={11}
                          radius={[0, 4, 4, 0]}
                        />
                        <Bar
                          dataKey="sellAmount"
                          fill="#FA5252"
                          barSize={11}
                          radius={[0, 4, 4, 0]}
                        />
                      </>
                    ) : stockMode === "net" ? (
                      <Bar
                        dataKey="netDeployed"
                        barSize={14}
                        radius={[0, 4, 4, 0]}
                      >
                        {visibleStocks.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={entry.netDeployed >= 0 ? "#20C997" : "#FA5252"}
                          />
                        ))}
                      </Bar>
                    ) : (
                      <>
                        <Bar
                          dataKey="buyCount"
                          stackId="ord"
                          fill="#3B5BDB"
                          barSize={14}
                          radius={[0, 0, 0, 0]}
                        />
                        <Bar
                          dataKey="sellCount"
                          stackId="ord"
                          fill="#FA5252"
                          barSize={14}
                          radius={[0, 4, 4, 0]}
                        />
                      </>
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Right: Conviction Map (Scatter) / Ticket Size Distribution */}
        <div className="lg:col-span-5 beta-card flex flex-col justify-between">
          <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between gap-2">
            <div>
              <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
                {insightMode === "conviction"
                  ? "Conviction Map"
                  : "Ticket Size Distribution"}
              </h2>
              <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                {insightMode === "conviction"
                  ? "Order frequency vs. total volume (bubble = avg size)"
                  : "Order count by trade size bucket (LKR)"}
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5] text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => setInsightMode("conviction")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  insightMode === "conviction"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Conviction
              </button>
              <button
                type="button"
                onClick={() => setInsightMode("tickets")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  insightMode === "tickets"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Ticket Size
              </button>
            </div>
          </div>

          <div className="px-4 pt-4 pb-2 h-[300px] w-full">
            {stockSeries.length === 0 ? (
              <div className="h-full flex items-center justify-center text-[13px] text-[#8A94A6]">
                No trades to plot.
              </div>
            ) : insightMode === "conviction" ? (
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart
                  margin={{ top: 12, right: 16, left: -8, bottom: 4 }}
                >
                  <CartesianGrid stroke="#F0F2F7" strokeDasharray="3 3" />
                  <XAxis
                    type="number"
                    dataKey="totalCount"
                    name="Orders"
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                  />
                  <YAxis
                    type="number"
                    dataKey="totalTurnover"
                    name="Volume"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    tickFormatter={formatAxisLKR}
                  />
                  <ZAxis
                    type="number"
                    dataKey="avgTicketSize"
                    range={[70, 320]}
                    name="Avg Ticket"
                  />
                  <Tooltip
                    cursor={{ strokeDasharray: "3 3", stroke: "#DCE1EC" }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const s: StockTransactionSummary = payload[0].payload;
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-bold text-[#1A1D29]">
                              {s.ticker}
                            </span>
                            <span className="text-[10.5px] font-semibold uppercase tracking-wide text-[#8A94A6]">
                              {s.status}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#8A94A6]">Orders</span>
                            <span className="font-semibold tabular-nums">
                              {s.totalCount} ({s.buyCount}B / {s.sellCount}S)
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#8A94A6]">Volume</span>
                            <span className="font-semibold tabular-nums">
                              {formatLKR(s.totalTurnover, compact)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#8A94A6]">Avg Ticket</span>
                            <span className="font-semibold tabular-nums text-[#3B5BDB]">
                              {formatLKR(s.avgTicketSize, compact)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Scatter data={stockSeries}>
                    {stockSeries.map((entry, idx) => (
                      <Cell
                        key={idx}
                        fill={STATUS_COLORS[entry.status]}
                        fillOpacity={0.82}
                        stroke={STATUS_COLORS[entry.status]}
                        strokeWidth={1.5}
                      />
                    ))}
                  </Scatter>
                </ScatterChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={ticketSizeBuckets}
                  margin={{ top: 12, right: 12, left: -16, bottom: 4 }}
                  barSize={26}
                >
                  <CartesianGrid
                    vertical={false}
                    stroke="#F0F2F7"
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                    dy={6}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    allowDecimals={false}
                    tick={{ fill: "#8A94A6", fontSize: 11 }}
                  />
                  <Tooltip
                    cursor={{ fill: "#F6F7FB" }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const b = payload[0].payload;
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                          <p className="text-[11px] font-medium text-[#8A94A6]">
                            Rs. {label}
                          </p>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#3B5BDB] font-medium">
                              Buy Orders
                            </span>
                            <span className="font-semibold tabular-nums">
                              {b.buyCount} ({formatLKR(b.buyAmount, true)})
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-[#E03131] font-medium">
                              Sell Orders
                            </span>
                            <span className="font-semibold tabular-nums">
                              {b.sellCount} ({formatLKR(b.sellAmount, true)})
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="buyCount"
                    stackId="size"
                    fill="#3B5BDB"
                    radius={[0, 0, 0, 0]}
                  />
                  <Bar
                    dataKey="sellCount"
                    stackId="size"
                    fill="#FA5252"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Minimal legend footer */}
          <div className="px-5 py-3 border-t border-[#F0F2F7] flex items-center justify-between text-[11px] text-[#8A94A6] flex-wrap gap-2">
            {insightMode === "conviction" ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#20C997]" />
                    Accumulating
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#3B5BDB]" />
                    Active
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#FA5252]" />
                    Exited
                  </span>
                </div>
                <span className="tabular-nums">X: Orders · Y: Volume</span>
              </>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#3B5BDB]" />
                    Buy orders
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#FA5252]" />
                    Sell orders
                  </span>
                </div>
                <span className="tabular-nums">
                  Avg {formatLKR(kpis.avgTradeSize, true)}/order
                </span>
              </>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
