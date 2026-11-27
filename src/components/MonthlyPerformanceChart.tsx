"use client";

import React, { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyOverviewRow } from "@/lib/analytics";
import {
  formatAxisLKR,
  formatLKR,
  formatPct,
  formatSignedLKR,
} from "@/lib/format";

type ChartMode = "growth" | "dividends" | "realized" | "combined";

interface MonthlyPerformanceChartProps {
  rows: MonthlyOverviewRow[];
  compact: boolean;
  bestMonth: { label: string; value: number; pct: number } | null;
  avgMonthlyGrowth: number;
  positiveMonths: number;
  totalGrowthMonths: number;
  totalOrganicGrowth: number;
}

export function MonthlyPerformanceChart({
  rows,
  compact,
  bestMonth,
  avgMonthlyGrowth,
  positiveMonths,
  totalGrowthMonths,
  totalOrganicGrowth,
}: MonthlyPerformanceChartProps) {
  const [mode, setMode] = useState<ChartMode>("growth");
  const [growthUnit, setGrowthUnit] = useState<"rs" | "pct">("rs");

  const chartData = useMemo(
    () =>
      rows.map((r) => ({
        label: r.label,
        monthShort: r.monthShort,
        organicGrowth: Math.round(r.organicGrowth),
        organicGrowthPct: Number(r.organicGrowthPct.toFixed(2)),
        cumulativeGrowth: Math.round(r.cumulativeGrowth),
        netCapitalFlow: Math.round(r.netCapitalFlow),
        dividends: Math.round(r.dividends),
        realizedGain: Math.round(r.realizedGain),
        netCashReturn: Math.round(r.netCashReturn),
        portfolioValue: Math.round(r.portfolioValue),
      })),
    [rows]
  );

  const periodDivTotal = useMemo(
    () => rows.reduce((s, r) => s + r.dividends, 0),
    [rows]
  );
  const periodRealizedTotal = useMemo(
    () => rows.reduce((s, r) => s + r.realizedGain, 0),
    [rows]
  );

  const tabs: { id: ChartMode; label: string }[] = [
    { id: "growth", label: "Portfolio Growth" },
    { id: "dividends", label: "Dividends" },
    { id: "realized", label: "Realized Gains" },
    { id: "combined", label: "Combined" },
  ];

  const subtitleMap: Record<ChartMode, string> = {
    growth: "Monthly organic market gain excluding capital inflows & exits",
    dividends: "Monthly dividend cash received across CSE holdings",
    realized: "Monthly realized gains & payouts from closed positions",
    combined: "Monthly organic growth alongside realized gains & dividends",
  };

  return (
    <div className="beta-card flex flex-col justify-between">
      {/* Header */}
      <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
            Monthly Performance
          </h2>
          <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
            {subtitleMap[mode]}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {mode === "growth" && (
            <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[8px] border border-[#ECEEF5] text-[11px]">
              <button
                type="button"
                onClick={() => setGrowthUnit("rs")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  growthUnit === "rs"
                    ? "bg-white text-[#1A1D29] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                Rs.
              </button>
              <button
                type="button"
                onClick={() => setGrowthUnit("pct")}
                className={`px-2 py-1 rounded-[6px] font-medium transition-all ${
                  growthUnit === "pct"
                    ? "bg-white text-[#1A1D29] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                %
              </button>
            </div>
          )}

          <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5]">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
                  mode === t.id
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Chart Body */}
      <div className="px-4 pt-4 pb-2 h-[265px] w-full">
        {chartData.length === 0 ? (
          <div className="h-full flex items-center justify-center text-[13px] text-[#8A94A6]">
            No monthly records available for this period.
          </div>
        ) : mode === "growth" ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
            >
              <defs>
                <linearGradient id="betaGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#3B5BDB" stopOpacity={0.18} />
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
                tickFormatter={(v) =>
                  growthUnit === "pct" ? `${v}%` : formatAxisLKR(v)
                }
              />
              <ReferenceLine y={0} stroke="#DCE1EC" strokeDasharray="3 3" />
              <Tooltip
                cursor={{ stroke: "#3B5BDB", strokeWidth: 1, strokeDasharray: "3 3" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const row = payload[0].payload;
                  return (
                    <div className="beta-tooltip px-3.5 py-2.5 text-[12px]">
                      <p className="text-[11px] font-medium text-[#8A94A6] mb-1">
                        {label}
                      </p>
                      <p className="font-bold text-[#1A1D29] tabular-nums">
                        {formatSignedLKR(row.organicGrowth, compact)}
                        <span
                          className={`ml-1.5 text-[11px] font-semibold ${
                            row.organicGrowthPct >= 0
                              ? "text-[#0CA678]"
                              : "text-[#E03131]"
                          }`}
                        >
                          ({formatPct(row.organicGrowthPct)})
                        </span>
                      </p>
                      <p className="text-[11px] text-[#8A94A6] mt-0.5 tabular-nums">
                        Net Flow: {formatSignedLKR(row.netCapitalFlow, compact)}
                      </p>
                      <p className="text-[11px] text-[#8A94A6] mt-0.5 tabular-nums">
                        Cumulative: {formatSignedLKR(row.cumulativeGrowth, compact)}
                      </p>
                    </div>
                  );
                }}
              />
              <Area
                type="monotone"
                dataKey={growthUnit === "pct" ? "organicGrowthPct" : "organicGrowth"}
                stroke="#3B5BDB"
                strokeWidth={2.5}
                fill="url(#betaGrowthGrad)"
                activeDot={{
                  r: 5,
                  fill: "#20C997",
                  stroke: "#E6FCF5",
                  strokeWidth: 4,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : mode === "dividends" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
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
                dy={8}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#8A94A6", fontSize: 11 }}
                tickFormatter={formatAxisLKR}
              />
              <Tooltip
                cursor={{ fill: "#F6F7FB" }}
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const val = Number(payload[0].value || 0);
                  return (
                    <div className="beta-tooltip px-3.5 py-2.5 text-[12px]">
                      <p className="text-[11px] font-medium text-[#8A94A6] mb-1">
                        {label}
                      </p>
                      <p className="font-bold text-[#6741D9] tabular-nums">
                        {formatLKR(val, compact)}
                      </p>
                      <p className="text-[11px] text-[#8A94A6] mt-0.5 tabular-nums">
                        Net (after 15% tax): {formatLKR(val * 0.85, compact)}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="dividends" fill="#7950F2" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : mode === "realized" ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 10, right: 12, left: -8, bottom: 0 }}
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
                  const val = Number(payload[0].value || 0);
                  return (
                    <div className="beta-tooltip px-3.5 py-2.5 text-[12px]">
                      <p className="text-[11px] font-medium text-[#8A94A6] mb-1">
                        {label}
                      </p>
                      <p
                        className={`font-bold tabular-nums ${
                          val >= 0 ? "text-[#0CA678]" : "text-[#E03131]"
                        }`}
                      >
                        {formatSignedLKR(val, compact)}
                      </p>
                    </div>
                  );
                }}
              />
              <Bar dataKey="realizedGain" radius={[6, 6, 0, 0]}>
                {chartData.map((entry, idx) => (
                  <Cell
                    key={`cell-${idx}`}
                    fill={entry.realizedGain >= 0 ? "#20C997" : "#FA5252"}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={chartData}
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
                content={({ active, payload, label }) => {
                  if (!active || !payload?.length) return null;
                  const r = payload[0].payload;
                  return (
                    <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1">
                      <p className="text-[11px] font-medium text-[#8A94A6]">
                        {label}
                      </p>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#3B5BDB] font-medium">Growth</span>
                        <span className="font-semibold tabular-nums">
                          {formatSignedLKR(r.organicGrowth, compact)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#0CA678] font-medium">Realized</span>
                        <span className="font-semibold tabular-nums">
                          {formatSignedLKR(r.realizedGain, compact)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-[#6741D9] font-medium">Dividends</span>
                        <span className="font-semibold tabular-nums">
                          {formatLKR(r.dividends, compact)}
                        </span>
                      </div>
                    </div>
                  );
                }}
              />
              <Bar
                dataKey="dividends"
                stackId="cash"
                fill="#7950F2"
                barSize={18}
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="realizedGain"
                stackId="cash"
                fill="#20C997"
                barSize={18}
                radius={[4, 4, 0, 0]}
              />
              <Line
                type="monotone"
                dataKey="organicGrowth"
                stroke="#3B5BDB"
                strokeWidth={2.5}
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
        )}
      </div>

      {/* Hairline-divided BetaCRM summary footer */}
      <div className="grid grid-cols-2 sm:grid-cols-4 border-t border-[#F0F2F7] divide-y sm:divide-y-0 sm:divide-x divide-[#F0F2F7]">
        <div className="px-4 py-3">
          <p className="text-[11px] text-[#8A94A6]">Best Growth Month</p>
          <p className="text-[13px] font-semibold text-[#1A1D29] mt-0.5 tabular-nums">
            {bestMonth
              ? `${bestMonth.label} (${formatPct(bestMonth.pct)})`
              : "—"}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] text-[#8A94A6]">Avg Monthly Growth</p>
          <p
            className={`text-[13px] font-semibold mt-0.5 tabular-nums ${
              avgMonthlyGrowth >= 0 ? "text-[#0CA678]" : "text-[#E03131]"
            }`}
          >
            {formatSignedLKR(avgMonthlyGrowth, compact)}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] text-[#8A94A6]">Positive Months</p>
          <p className="text-[13px] font-semibold text-[#1A1D29] mt-0.5 tabular-nums">
            {positiveMonths} / {totalGrowthMonths}
            {totalGrowthMonths > 0
              ? ` (${Math.round((positiveMonths / totalGrowthMonths) * 100)}%)`
              : ""}
          </p>
        </div>
        <div className="px-4 py-3">
          <p className="text-[11px] text-[#8A94A6]">
            {mode === "dividends"
              ? "Period Dividends"
              : mode === "realized"
                ? "Period Realized"
                : "Total Organic Growth"}
          </p>
          <p className="text-[13px] font-semibold text-[#3B5BDB] mt-0.5 tabular-nums">
            {mode === "dividends"
              ? formatLKR(periodDivTotal, compact)
              : mode === "realized"
                ? formatSignedLKR(periodRealizedTotal, compact)
                : formatSignedLKR(totalOrganicGrowth, compact)}
          </p>
        </div>
      </div>
    </div>
  );
}
