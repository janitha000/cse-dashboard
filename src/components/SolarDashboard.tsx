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
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  BatteryCharging,
  ExternalLink,
  PiggyBank,
  Receipt,
  Sun,
  Zap,
} from "lucide-react";
import {
  SOLAR_SHEET_VIEW_URL,
  type SolarBillingCycle,
  type SolarCalendarMonth,
} from "@/lib/solar-sheets";
import { buildSolarDashboard } from "@/lib/solar-analytics";
import { formatAxisLKR, formatLKR, formatNum } from "@/lib/format";
import { KpiCard } from "./KpiCard";

type MainChartMode = "savings" | "energy" | "monthly";
type MixMode = "cost" | "energy";
type SortKey =
  | "order"
  | "totalSolar"
  | "exportedSolar"
  | "selfConsumedSolar"
  | "imported"
  | "totalConsumed"
  | "netGridUnits"
  | "netBillPaid"
  | "totalConsumePrice"
  | "savings"
  | "savingsRatePct";
type SortDir = "asc" | "desc";

interface SolarDashboardProps {
  cycles: SolarBillingCycle[];
  calendarMonths: SolarCalendarMonth[];
  selectedFY: string;
  compact: boolean;
  connected: boolean;
}

function formatKwh(val: number): string {
  return `${Math.round(val).toLocaleString("en-US")} kWh`;
}

export function SolarDashboard({
  cycles,
  calendarMonths,
  selectedFY,
  compact,
  connected,
}: SolarDashboardProps) {
  const [chartMode, setChartMode] = useState<MainChartMode>("savings");
  const [mixMode, setMixMode] = useState<MixMode>("cost");
  const [sortKey, setSortKey] = useState<SortKey>("order");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const data = useMemo(
    () => buildSolarDashboard(cycles, calendarMonths, selectedFY),
    [cycles, calendarMonths, selectedFY]
  );

  const { kpis, cycleSeries, calendarMonths: scopedCalMonths } = data;

  const avgCalMonthSolar = useMemo(() => {
    const fullMonths = scopedCalMonths.filter((m) => !m.partial);
    const pool = fullMonths.length > 0 ? fullMonths : scopedCalMonths;
    if (pool.length === 0) return 0;
    return pool.reduce((s, m) => s + m.solarKwh, 0) / pool.length;
  }, [scopedCalMonths]);

  const sortedCycles = useMemo(() => {
    const indexed = cycleSeries.map((c, idx) => ({ ...c, _order: idx }));
    indexed.sort((a, b) => {
      const av = sortKey === "order" ? a._order : a[sortKey];
      const bv = sortKey === "order" ? b._order : b[sortKey];
      return sortDir === "asc" ? av - bv : bv - av;
    });
    return indexed;
  }, [cycleSeries, sortKey, sortDir]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const costMixData = useMemo(
    () => [
      {
        name: "Solar Savings",
        value: Math.max(0, kpis.totalSavings),
        color: "#20C997",
      },
      {
        name: "Net Bill Paid",
        value: Math.max(0, kpis.totalNetBillPaid),
        color: "#FA5252",
      },
    ],
    [kpis.totalSavings, kpis.totalNetBillPaid]
  );

  const energyMixData = useMemo(
    () => [
      {
        name: "Exported to Grid",
        value: Math.max(0, kpis.totalExportedKwh),
        color: "#F59F00",
      },
      {
        name: "Self-Consumed Solar",
        value: Math.max(0, kpis.totalSelfConsumedKwh),
        color: "#20C997",
      },
      {
        name: "Grid Imported",
        value: Math.max(0, kpis.totalImportedKwh),
        color: "#3B5BDB",
      },
    ],
    [kpis.totalExportedKwh, kpis.totalSelfConsumedKwh, kpis.totalImportedKwh]
  );

  if (!connected && cycles.length === 0) {
    return (
      <div className="beta-card px-6 py-14 text-center">
        <div className="w-10 h-10 rounded-[10px] bg-[#FFF8E6] text-[#D97706] flex items-center justify-center mx-auto mb-3">
          <Sun className="w-5 h-5" />
        </div>
        <p className="text-[14px] font-semibold text-[#1A1D29]">
          Solar Performance Google Sheet not connected
        </p>
        <p className="text-[12.5px] text-[#8A94A6] mt-1 max-w-md mx-auto">
          Unable to load billing cycles from the Solar Performance sheet. Verify the sheet is shared as
          view-only or check{" "}
          <code className="font-mono text-[11.5px] text-[#3B5BDB]">
            SOLAR_SHEET_CSV_URL
          </code>
          .
        </p>
      </div>
    );
  }

  const SortHeader = ({
    label,
    colKey,
    align = "right",
  }: {
    label: string;
    colKey: SortKey;
    align?: "left" | "right";
  }) => {
    const active = sortKey === colKey;
    return (
      <th
        className={`px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider select-none cursor-pointer transition-colors hover:text-[#1A1D29] ${
          align === "left" ? "text-left" : "text-right"
        } ${active ? "text-[#3B5BDB]" : "text-[#8A94A6]"}`}
        onClick={() => toggleSort(colKey)}
      >
        <span
          className={`inline-flex items-center gap-1 ${
            align === "right" ? "justify-end" : "justify-start"
          }`}
        >
          {label}
          {active ? (
            sortDir === "desc" ? (
              <ArrowDown className="w-3 h-3" />
            ) : (
              <ArrowUp className="w-3 h-3" />
            )
          ) : (
            <ArrowUpDown className="w-2.5 h-2.5 opacity-45" />
          )}
        </span>
      </th>
    );
  };

  return (
    <div className="space-y-4">
      {/* Section Sub-Header */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#FFF8E6] text-[#D97706] px-2.5 py-1 text-[11.5px] font-semibold">
            <Sun className="w-3.5 h-3.5" />
            Solar Performance
          </span>
          <span className="text-[12px] text-[#8A94A6] tabular-nums truncate">
            {kpis.cycleCount} billing {kpis.cycleCount === 1 ? "cycle" : "cycles"} · {kpis.dateRangeLabel}
          </span>
        </div>

        <a
          href={SOLAR_SHEET_VIEW_URL}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] border border-[#ECEEF5] bg-white text-[11.5px] font-medium text-[#5A6478] hover:text-[#3B5BDB] hover:bg-[#F9FAFD] transition-colors"
          title="Open Solar Performance Google Sheet"
        >
          Open Solar Sheet
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Row 1: 4 Hero KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard
          label="Total Solar Savings"
          value={formatLKR(kpis.totalSavings, compact)}
          deltaText={`${kpis.overallSavingsRatePct.toFixed(1)}% saved`}
          deltaPositive={kpis.totalSavings >= 0}
          subtitle={`Avg ${formatLKR(kpis.avgSavingsPerCycle, compact)}/cycle · Base ${formatLKR(kpis.totalConsumePrice, compact)}`}
          tone="mint"
          icon={<PiggyBank className="w-5 h-5" />}
        />

        <KpiCard
          label="Total Solar Generated"
          value={`${formatNum(kpis.totalSolarKwh, false)} kWh`}
          deltaText={`${kpis.solarCoveragePct.toFixed(1)}% offset`}
          deltaPositive={true}
          subtitle={
            kpis.bestSolarCycle
              ? `Avg ${Math.round(kpis.avgSolarPerCycle)} kWh/cycle · Peak ${Math.round(kpis.bestSolarCycle.totalSolar)} (${kpis.bestSolarCycle.label})`
              : `Avg ${Math.round(kpis.avgSolarPerCycle)} kWh/cycle`
          }
          tone="amber"
          icon={<Sun className="w-5 h-5" />}
        />

        <KpiCard
          label="Grid Export & Self-Use"
          value={`${formatNum(kpis.totalExportedKwh, false)} kWh`}
          deltaText={`${kpis.exportSharePct.toFixed(0)}% exported`}
          deltaPositive={true}
          subtitle={`Self-used ${formatNum(kpis.totalSelfConsumedKwh, false)} kWh (${kpis.selfUseSharePct.toFixed(0)}%) · ${kpis.netExportCycles} credit ${kpis.netExportCycles === 1 ? "cycle" : "cycles"}`}
          tone="cobalt"
          icon={<BatteryCharging className="w-5 h-5" />}
        />

        <KpiCard
          label="Net Electricity Bill"
          value={formatLKR(kpis.totalNetBillPaid, compact)}
          deltaText={
            kpis.totalCreditsEarned > 0
              ? `${formatLKR(kpis.totalCreditsEarned, compact)} credits`
              : `${formatLKR(kpis.effectiveCostPerKwh, false)}/kWh`
          }
          deltaPositive={kpis.totalCreditsEarned > 0 || kpis.totalNetBillPaid <= 0}
          subtitle={`Rs. ${kpis.effectiveCostPerKwh.toFixed(1)}/kWh net vs Rs. ${kpis.hypotheticalCostPerKwh.toFixed(1)}/kWh without solar`}
          tone="violet"
          icon={<Receipt className="w-5 h-5" />}
        />
      </section>

      {/* Row 2: 8-col Performance Chart + 4-col Mix & Highlights */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Main Interactive Chart */}
        <div className="lg:col-span-8 beta-card p-5 flex flex-col">
          <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
            <div>
              <h2 className="text-[14px] font-bold text-[#1A1D29]">
                {chartMode === "savings"
                  ? "Billing Cycle Savings & Cumulative Impact"
                  : chartMode === "energy"
                  ? "Solar Generation vs Household Consumption"
                  : "Calendar Month Solar Generation"}
              </h2>
              <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                {chartMode === "savings"
                  ? "Actual savings per billing cycle (Rs.) against utility bill paid and cumulative savings"
                  : chartMode === "energy"
                  ? "Cycle solar output (kWh) compared with exported solar, grid imports, and total consumption"
                  : "Reconstructed calendar-month solar generation (kWh) from split meter readings"}
              </p>
            </div>

            <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[8px] border border-[#ECEEF5]">
              {(
                [
                  { id: "savings", label: "Savings (Rs.)" },
                  { id: "energy", label: "Energy (kWh)" },
                  { id: "monthly", label: "Monthly Solar" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setChartMode(tab.id)}
                  className={`px-2.5 py-1 rounded-[6px] text-[11.5px] font-semibold transition-all ${
                    chartMode === tab.id
                      ? "bg-white text-[#3B5BDB] shadow-[0_1px_3px_rgba(24,39,75,0.08)]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[300px] w-full">
            {chartMode === "savings" ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={cycleSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#ECEEF5"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={{ stroke: "#ECEEF5" }}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={formatAxisLKR}
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={false}
                    tickLine={false}
                    width={48}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    tickFormatter={formatAxisLKR}
                    tick={{ fontSize: 11, fill: "#3B5BDB" }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as (typeof cycleSeries)[number];
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                          <div className="flex items-center justify-between gap-3 border-b border-[#F0F2F7] pb-1.5">
                            <span className="font-bold text-[#1A1D29]">
                              {p.label}
                            </span>
                            {p.billDate && (
                              <span className="text-[10.5px] text-[#8A94A6] tabular-nums">
                                {p.billDate}
                              </span>
                            )}
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Solar Savings</span>
                            <span className="font-bold text-[#0CA678] tabular-nums">
                              {formatLKR(p.savings, false)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">
                              {p.isNetExporter ? "Grid Credit Earned" : "CEB Bill Paid"}
                            </span>
                            <span
                              className={`font-semibold tabular-nums ${
                                p.isNetExporter ? "text-[#3B5BDB]" : "text-[#E03131]"
                              }`}
                            >
                              {p.isNetExporter ? "+" : ""}
                              {formatLKR(p.billPrice, false)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Without Solar</span>
                            <span className="font-medium text-[#1A1D29] tabular-nums">
                              {formatLKR(p.totalConsumePrice, false)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4 pt-1 border-t border-[#F0F2F7]">
                            <span className="text-[#5A6478]">Cumulative Saved</span>
                            <span className="font-bold text-[#3B5BDB] tabular-nums">
                              {formatLKR(p.cumulativeSavings, false)}
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="savings"
                    name="Solar Savings"
                    fill="#20C997"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="billPaidOnly"
                    name="CEB Bill Paid"
                    fill="#FA5252"
                    fillOpacity={0.78}
                    radius={[5, 5, 0, 0]}
                    maxBarSize={18}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="cumulativeSavings"
                    name="Cumulative Savings"
                    stroke="#3B5BDB"
                    strokeWidth={2.5}
                    dot={{ r: 3, fill: "#3B5BDB", strokeWidth: 0 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : chartMode === "energy" ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={cycleSeries}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#ECEEF5"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={{ stroke: "#ECEEF5" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => `${v}`}
                  />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as (typeof cycleSeries)[number];
                      return (
                        <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                          <div className="flex items-center justify-between gap-3 border-b border-[#F0F2F7] pb-1.5">
                            <span className="font-bold text-[#1A1D29]">
                              {p.label}
                            </span>
                            <span
                              className={`text-[10.5px] font-semibold px-1.5 py-0.5 rounded ${
                                p.isNetExporter
                                  ? "bg-[#E6FCF5] text-[#0CA678]"
                                  : "bg-[#FFF8E6] text-[#D97706]"
                              }`}
                            >
                              {p.isNetExporter ? "Net Exporter" : "Net Importer"}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Total Solar</span>
                            <span className="font-bold text-[#D97706] tabular-nums">
                              {formatKwh(p.totalSolar)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Exported Solar</span>
                            <span className="font-semibold text-[#0CA678] tabular-nums">
                              {formatKwh(p.exportedSolar)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Self-Consumed</span>
                            <span className="font-medium text-[#1A1D29] tabular-nums">
                              {formatKwh(p.selfConsumedSolar)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4">
                            <span className="text-[#5A6478]">Grid Imported</span>
                            <span className="font-semibold text-[#3B5BDB] tabular-nums">
                              {formatKwh(p.imported)}
                            </span>
                          </div>
                          <div className="flex justify-between gap-4 pt-1 border-t border-[#F0F2F7]">
                            <span className="text-[#5A6478]">Total Consumed</span>
                            <span className="font-bold text-[#1A1D29] tabular-nums">
                              {formatKwh(p.totalConsumed)} ({p.solarCoveragePct.toFixed(0)}% solar)
                            </span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="totalConsumed"
                    name="Total Consumed"
                    fill="#EEF2FF"
                    stroke="#8A94A6"
                    strokeWidth={1.5}
                    strokeDasharray="4 3"
                  />
                  <Bar
                    dataKey="exportedSolar"
                    stackId="solar"
                    name="Exported Solar"
                    fill="#F59F00"
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="selfConsumedSolar"
                    stackId="solar"
                    name="Self-Consumed"
                    fill="#20C997"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Line
                    type="monotone"
                    dataKey="imported"
                    name="Grid Imported"
                    stroke="#3B5BDB"
                    strokeWidth={2.2}
                    dot={{ r: 3, fill: "#3B5BDB", strokeWidth: 0 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={scopedCalMonths}
                  margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#ECEEF5"
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={{ stroke: "#ECEEF5" }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: "#8A94A6" }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => `${v}`}
                  />
                  {avgCalMonthSolar > 0 && (
                    <ReferenceLine
                      y={avgCalMonthSolar}
                      stroke="#3B5BDB"
                      strokeDasharray="4 4"
                      label={{
                        value: `Avg ${Math.round(avgCalMonthSolar)} kWh`,
                        position: "insideTopRight",
                        fill: "#3B5BDB",
                        fontSize: 11,
                        fontWeight: 600,
                      }}
                    />
                  )}
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const p = payload[0].payload as SolarCalendarMonth;
                      return (
                        <div className="beta-tooltip px-3 py-2 text-[12px] space-y-1">
                          <div className="font-bold text-[#1A1D29]">
                            {p.label}
                            {p.partial ? " (partial)" : ""}
                          </div>
                          <div className="text-[#D97706] font-bold tabular-nums">
                            {formatKwh(p.solarKwh)}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="solarKwh"
                    name="Monthly Solar (kWh)"
                    radius={[5, 5, 0, 0]}
                    maxBarSize={28}
                  >
                    {scopedCalMonths.map((entry) => (
                      <Cell
                        key={entry.yearMonth}
                        fill={entry.partial ? "#FCD34D" : "#F59F00"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart Legend */}
          <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center justify-between gap-3 flex-wrap text-[11.5px] text-[#5A6478]">
            {chartMode === "savings" ? (
              <div className="flex items-center gap-4 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                  Solar Savings
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FA5252]/80" />
                  CEB Bill Paid
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#3B5BDB]" />
                  Cumulative Savings
                </span>
              </div>
            ) : chartMode === "energy" ? (
              <div className="flex items-center gap-4 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F59F00]" />
                  Exported Solar
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                  Self-Consumed
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-[#3B5BDB]" />
                  Grid Imported
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 border-t border-dashed border-[#8A94A6]" />
                  Total Consumed
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-4 flex-wrap">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#F59F00]" />
                  Full Calendar Month
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#FCD34D]" />
                  Partial Month
                </span>
              </div>
            )}

            <span className="text-[#8A94A6] tabular-nums">
              {kpis.netExportCycles > 0
                ? `${kpis.netExportCycles} net-export credit ${kpis.netExportCycles === 1 ? "cycle" : "cycles"}`
                : "All cycles net-import"}
            </span>
          </div>
        </div>

        {/* Right 4-Col: Cost / Energy Mix Donut + Key Highlights */}
        <div className="lg:col-span-4 beta-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h2 className="text-[14px] font-bold text-[#1A1D29]">
                  {mixMode === "cost" ? "Bill Offset Breakdown" : "Energy Distribution"}
                </h2>
                <p className="text-[11.5px] text-[#8A94A6]">
                  {mixMode === "cost"
                    ? "Savings vs net bill paid"
                    : "Exported, self-used & imported kWh"}
                </p>
              </div>
              <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[7px] border border-[#ECEEF5]">
                <button
                  type="button"
                  onClick={() => setMixMode("cost")}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-semibold transition-all ${
                    mixMode === "cost"
                      ? "bg-white text-[#3B5BDB] shadow-[0_1px_2px_rgba(24,39,75,0.08)]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  Cost
                </button>
                <button
                  type="button"
                  onClick={() => setMixMode("energy")}
                  className={`px-2 py-0.5 rounded-[5px] text-[11px] font-semibold transition-all ${
                    mixMode === "energy"
                      ? "bg-white text-[#3B5BDB] shadow-[0_1px_2px_rgba(24,39,75,0.08)]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  kWh
                </button>
              </div>
            </div>

            <div className="h-[175px] relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={mixMode === "cost" ? costMixData : energyMixData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={74}
                    paddingAngle={2}
                    strokeWidth={0}
                  >
                    {(mixMode === "cost" ? costMixData : energyMixData).map(
                      (entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      )
                    )}
                  </Pie>
                  <Tooltip
                    formatter={(value) =>
                      mixMode === "cost"
                        ? formatLKR(Number(value), false)
                        : formatKwh(Number(value))
                    }
                    contentStyle={{
                      borderRadius: "10px",
                      border: "1px solid #ECEEF5",
                      boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                      fontSize: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-[10.5px] font-medium text-[#8A94A6]">
                  {mixMode === "cost" ? "Saved Rate" : "Solar Offset"}
                </span>
                <span className="text-[19px] font-bold text-[#1A1D29] tabular-nums">
                  {mixMode === "cost"
                    ? `${kpis.overallSavingsRatePct.toFixed(1)}%`
                    : `${kpis.solarCoveragePct.toFixed(1)}%`}
                </span>
              </div>
            </div>
          </div>

          {/* Highlights list */}
          <div className="mt-3 pt-3 border-t border-[#F0F2F7] space-y-2.5 text-[12px]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8A94A6] inline-flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-[#0CA678]" />
                Best Savings Cycle
              </span>
              <span className="font-semibold text-[#1A1D29] tabular-nums">
                {kpis.bestSavingsCycle
                  ? `${kpis.bestSavingsCycle.label} · ${formatLKR(kpis.bestSavingsCycle.savings, compact)}`
                  : "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8A94A6] inline-flex items-center gap-1.5">
                <Sun className="w-3.5 h-3.5 text-[#D97706]" />
                Peak Generation
              </span>
              <span className="font-semibold text-[#1A1D29] tabular-nums">
                {kpis.bestSolarCycle
                  ? `${kpis.bestSolarCycle.label} · ${Math.round(kpis.bestSolarCycle.totalSolar)} kWh`
                  : "—"}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8A94A6]">Total Consumed</span>
              <span className="font-semibold text-[#1A1D29] tabular-nums">
                {formatKwh(kpis.totalConsumedKwh)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[#8A94A6]">Bills Paid / Credits</span>
              <span className="font-semibold tabular-nums">
                <span className="text-[#E03131]">
                  {formatLKR(kpis.totalBillsPaid, compact)}
                </span>
                <span className="text-[#8A94A6]"> / </span>
                <span className="text-[#0CA678]">
                  +{formatLKR(kpis.totalCreditsEarned, compact)}
                </span>
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Row 3: Sortable Billing Cycle Breakdown Table */}
      <section className="beta-card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#F0F2F7] flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-[14px] font-bold text-[#1A1D29]">
              Billing Cycle Ledger
            </h2>
            <p className="text-[11.5px] text-[#8A94A6]">
              Click any column header to sort · Negative Net Grid &amp; green Bill indicate net-export credit cycles
            </p>
          </div>
          <span className="text-[11.5px] font-medium text-[#8A94A6] tabular-nums">
            {sortedCycles.length} {sortedCycles.length === 1 ? "cycle" : "cycles"}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px] border-collapse">
            <thead>
              <tr className="bg-[#F9FAFD] border-b border-[#ECEEF5]">
                <SortHeader label="Cycle" colKey="order" align="left" />
                <SortHeader label="Solar (kWh)" colKey="totalSolar" />
                <SortHeader label="Exported" colKey="exportedSolar" />
                <SortHeader label="Self-Use" colKey="selfConsumedSolar" />
                <SortHeader label="Imported" colKey="imported" />
                <SortHeader label="Consumed" colKey="totalConsumed" />
                <SortHeader label="Net Grid" colKey="netGridUnits" />
                <SortHeader label="Bill / Credit" colKey="netBillPaid" />
                <SortHeader label="Without Solar" colKey="totalConsumePrice" />
                <SortHeader label="Savings" colKey="savings" />
                <SortHeader label="Saved %" colKey="savingsRatePct" />
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F7]">
              {sortedCycles.map((row) => (
                <tr
                  key={row.id}
                  className="hover:bg-[#F9FAFD] transition-colors"
                >
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <div className="font-semibold text-[#1A1D29]">
                      {row.label}
                    </div>
                    {row.billDate && (
                      <div className="text-[10.5px] text-[#8A94A6] tabular-nums">
                        {row.billDate}
                      </div>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-[#D97706] tabular-nums">
                    {formatNum(row.totalSolar, false)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#5A6478] tabular-nums">
                    {formatNum(row.exportedSolar, false)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#5A6478] tabular-nums">
                    {formatNum(row.selfConsumedSolar, false)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#5A6478] tabular-nums">
                    {formatNum(row.imported, false)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-medium text-[#1A1D29] tabular-nums">
                    {formatNum(row.totalConsumed, false)}
                  </td>
                  <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                        row.isNetExporter
                          ? "bg-[#E6FCF5] text-[#0CA678]"
                          : "bg-[#F6F7FB] text-[#5A6478]"
                      }`}
                    >
                      {row.isNetExporter
                        ? `-${formatNum(Math.abs(row.netGridUnits), false)} exp`
                        : `+${formatNum(row.netGridUnits, false)} imp`}
                    </span>
                  </td>
                  <td
                    className={`px-3 py-2.5 text-right font-semibold tabular-nums whitespace-nowrap ${
                      row.isNetExporter ? "text-[#0CA678]" : "text-[#E03131]"
                    }`}
                  >
                    {row.isNetExporter
                      ? `+${formatLKR(row.billPrice, compact)}`
                      : formatLKR(row.billPrice, compact)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                    {formatLKR(row.totalConsumePrice, compact)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-[#0CA678] tabular-nums whitespace-nowrap">
                    {formatLKR(row.savings, compact)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                    <span
                      className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-semibold ${
                        row.savingsRatePct >= 100
                          ? "bg-[#E6FCF5] text-[#0CA678]"
                          : "bg-[#EEF2FF] text-[#3B5BDB]"
                      }`}
                    >
                      {row.savingsRatePct.toFixed(0)}%
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-[#F6F7FB] border-t border-[#ECEEF5] font-bold text-[#1A1D29]">
                <td className="px-3 py-2.5">Total ({kpis.cycleCount})</td>
                <td className="px-3 py-2.5 text-right text-[#D97706] tabular-nums">
                  {formatNum(kpis.totalSolarKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {formatNum(kpis.totalExportedKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {formatNum(kpis.totalSelfConsumedKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {formatNum(kpis.totalImportedKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {formatNum(kpis.totalConsumedKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums">
                  {kpis.totalImportedKwh - kpis.totalExportedKwh >= 0 ? "+" : ""}
                  {formatNum(kpis.totalImportedKwh - kpis.totalExportedKwh, false)}
                </td>
                <td className="px-3 py-2.5 text-right text-[#E03131] tabular-nums whitespace-nowrap">
                  {formatLKR(kpis.totalNetBillPaid, compact)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                  {formatLKR(kpis.totalConsumePrice, compact)}
                </td>
                <td className="px-3 py-2.5 text-right text-[#0CA678] tabular-nums whitespace-nowrap">
                  {formatLKR(kpis.totalSavings, compact)}
                </td>
                <td className="px-3 py-2.5 text-right text-[#3B5BDB] tabular-nums">
                  {kpis.overallSavingsRatePct.toFixed(1)}%
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>
    </div>
  );
}
