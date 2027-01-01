"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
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
  Briefcase,
  Coins,
  ExternalLink,
  Flame,
  Gift,
  Landmark,
  LayoutDashboard,
  PieChart as PieChartIcon,
  Receipt,
  Scale,
  Target,
  TrendingUp,
  Wallet,
} from "lucide-react";
import {
  FINANCIALS_SHEET_VIEW_URL,
  type FinancialMonthCapital,
  type FinancialMonthIncome,
} from "@/lib/financials-sheets";
import {
  buildFinancialsDashboard,
  buildMonthlyFireSummary,
  DEFAULT_FIXED_MONTHLY_EXPENSE,
  type SalaryScope,
} from "@/lib/financials-analytics";
import type { LoansDBState } from "@/lib/types";
import {
  formatAxisLKR,
  formatLKR,
  formatPct,
  formatSignedLKR,
} from "@/lib/format";
import { KpiCard } from "./KpiCard";

type SubView = "overview" | "income" | "networth" | "fire";
type SalaryCurrency = "LKR" | "USD";
type SortDir = "asc" | "desc";

type FireSortKey =
  | "yearMonth"
  | "passiveIncome"
  | "fixedExpense"
  | "vehicleLoan"
  | "odSettlements"
  | "odInterest"
  | "totalObligations"
  | "netSurplus"
  | "fireCoveragePct";

type IncomeSortKey =
  | "yearMonth"
  | "lkrFd"
  | "usdFd"
  | "calUt"
  | "tBill"
  | "dividends"
  | "totalPassive"
  | "severanceOther"
  | "activeSalaryLkr"
  | "combinedIncomeLkr";

type CapitalSortKey =
  | "yearMonth"
  | "ndbTotal"
  | "commercial"
  | "calUt"
  | "treasuryBills"
  | "stockMarket"
  | "ndbWealth"
  | "totalNetWorth"
  | "momChange";

interface FinancialsDashboardProps {
  incomeMonths: FinancialMonthIncome[];
  capitalMonths: FinancialMonthCapital[];
  loansData?: LoansDBState;
  loansConnected?: boolean;
  selectedFY: string;
  compact: boolean;
  connected: boolean;
}

function formatUSD(value: number, compact = false): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (compact && abs >= 1_000) {
    return `${sign}$${(abs / 1_000).toFixed(1)}K`;
  }
  return `${sign}$${Math.round(abs).toLocaleString("en-US")}`;
}

export function FinancialsDashboard({
  incomeMonths,
  capitalMonths,
  loansData,
  loansConnected = false,
  selectedFY,
  compact,
  connected,
}: FinancialsDashboardProps) {
  const [subView, setSubView] = useState<SubView>("overview");
  const [salaryScope, setSalaryScope] = useState<SalaryScope>("household");
  const [salaryCurrency, setSalaryCurrency] = useState<SalaryCurrency>("LKR");
  const [nwEvolutionMode, setNwEvolutionMode] = useState<"lkr" | "pct">("lkr");
  const [nwAllocView, setNwAllocView] = useState<"institution" | "category">("institution");
  const [passiveBaselineInput, setPassiveBaselineInput] = useState<string>("400,000");
  const [fireFixedExpenseInput, setFireFixedExpenseInput] = useState<string>("500,000");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("financials.passiveIncomeBaseline");
      if (saved !== null) {
        setPassiveBaselineInput(saved);
      }
      const savedFixed = window.localStorage.getItem("financials.fireFixedExpense");
      if (savedFixed !== null) {
        setFireFixedExpenseInput(savedFixed);
      }
    } catch {
      // Ignore storage access issues
    }
  }, []);

  const handleFireFixedExpenseChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.,]/g, "");
    setFireFixedExpenseInput(cleaned);
    try {
      window.localStorage.setItem("financials.fireFixedExpense", cleaned);
    } catch {
      // Ignore storage access issues
    }
  };

  const fireFixedExpense = useMemo(() => {
    const numeric = Number(fireFixedExpenseInput.replace(/,/g, "").trim());
    return Number.isFinite(numeric) && numeric >= 0
      ? numeric
      : DEFAULT_FIXED_MONTHLY_EXPENSE;
  }, [fireFixedExpenseInput]);

  const handleFireFixedExpenseBlur = () => {
    const formatted = Math.round(fireFixedExpense).toLocaleString("en-US");
    setFireFixedExpenseInput(formatted);
    try {
      window.localStorage.setItem("financials.fireFixedExpense", formatted);
    } catch {
      // Ignore storage access issues
    }
  };

  const handlePassiveBaselineChange = (raw: string) => {
    const cleaned = raw.replace(/[^0-9.,]/g, "");
    setPassiveBaselineInput(cleaned);
    try {
      window.localStorage.setItem("financials.passiveIncomeBaseline", cleaned);
    } catch {
      // Ignore storage access issues
    }
  };

  const passiveBaseline = useMemo(() => {
    const numeric = Number(passiveBaselineInput.replace(/,/g, "").trim());
    return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
  }, [passiveBaselineInput]);

  const handlePassiveBaselineBlur = () => {
    if (passiveBaseline !== null) {
      const formatted = Math.round(passiveBaseline).toLocaleString("en-US");
      setPassiveBaselineInput(formatted);
      try {
        window.localStorage.setItem("financials.passiveIncomeBaseline", formatted);
      } catch {
        // Ignore storage access issues
      }
    }
  };

  const [incSortKey, setIncSortKey] = useState<IncomeSortKey>("yearMonth");
  const [incSortDir, setIncSortDir] = useState<SortDir>("desc");

  const [capSortKey, setCapSortKey] = useState<CapitalSortKey>("yearMonth");
  const [capSortDir, setCapSortDir] = useState<SortDir>("desc");

  const [fireSortKey, setFireSortKey] = useState<FireSortKey>("yearMonth");
  const [fireSortDir, setFireSortDir] = useState<SortDir>("desc");

  const data = useMemo(
    () =>
      buildFinancialsDashboard(
        incomeMonths,
        capitalMonths,
        selectedFY,
        salaryScope
      ),
    [incomeMonths, capitalMonths, selectedFY, salaryScope]
  );

  const fireSummary = useMemo(
    () =>
      buildMonthlyFireSummary(
        incomeMonths,
        loansData,
        selectedFY,
        fireFixedExpense
      ),
    [incomeMonths, loansData, selectedFY, fireFixedExpense]
  );

  const {
    kpis,
    incomeSeries,
    capitalSeries,
    passiveSourceSlices,
    allocationSlices,
    categoryAllocationSlices,
    assetContributions,
    netWorthStats,
  } = data;

  const ndbBreakdownSeries = useMemo(
    () => capitalSeries.filter((c) => c.hasNdbBreakdown),
    [capitalSeries]
  );

  const yieldSeries = useMemo(
    () => capitalSeries.filter((c) => c.annualizedYieldPct !== null),
    [capitalSeries]
  );

  const activeNwAllocSlices =
    nwAllocView === "category" ? categoryAllocationSlices : allocationSlices;

  const maxAssetAbsDelta = useMemo(
    () =>
      assetContributions.reduce((m, a) => Math.max(m, Math.abs(a.delta)), 0),
    [assetContributions]
  );

  const sortedIncome = useMemo(() => {
    const arr = [...incomeSeries];
    arr.sort((a, b) => {
      if (incSortKey === "yearMonth") {
        return incSortDir === "asc"
          ? a.yearMonth.localeCompare(b.yearMonth)
          : b.yearMonth.localeCompare(a.yearMonth);
      }
      return incSortDir === "asc"
        ? a[incSortKey] - b[incSortKey]
        : b[incSortKey] - a[incSortKey];
    });
    return arr;
  }, [incomeSeries, incSortKey, incSortDir]);

  const sortedCapital = useMemo(() => {
    const arr = [...capitalSeries];
    arr.sort((a, b) => {
      if (capSortKey === "yearMonth") {
        return capSortDir === "asc"
          ? a.yearMonth.localeCompare(b.yearMonth)
          : b.yearMonth.localeCompare(a.yearMonth);
      }
      return capSortDir === "asc"
        ? a[capSortKey] - b[capSortKey]
        : b[capSortKey] - a[capSortKey];
    });
    return arr;
  }, [capitalSeries, capSortKey, capSortDir]);

  const toggleIncSort = (key: IncomeSortKey) => {
    if (incSortKey === key) setIncSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setIncSortKey(key);
      setIncSortDir("desc");
    }
  };

  const toggleCapSort = (key: CapitalSortKey) => {
    if (capSortKey === key) setCapSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setCapSortKey(key);
      setCapSortDir("desc");
    }
  };

  const sortedFire = useMemo(() => {
    const arr = [...fireSummary.months];
    arr.sort((a, b) => {
      if (fireSortKey === "yearMonth") {
        return fireSortDir === "asc"
          ? a.yearMonth.localeCompare(b.yearMonth)
          : b.yearMonth.localeCompare(a.yearMonth);
      }
      return fireSortDir === "asc"
        ? a[fireSortKey] - b[fireSortKey]
        : b[fireSortKey] - a[fireSortKey];
    });
    return arr;
  }, [fireSummary.months, fireSortKey, fireSortDir]);

  const toggleFireSort = (key: FireSortKey) => {
    if (fireSortKey === key) setFireSortDir((d) => (d === "desc" ? "asc" : "desc"));
    else {
      setFireSortKey(key);
      setFireSortDir("desc");
    }
  };

  if (!connected && incomeMonths.length === 0 && capitalMonths.length === 0) {
    return (
      <div className="beta-card px-6 py-14 text-center">
        <div className="w-10 h-10 rounded-[10px] bg-[#F3F0FF] text-[#6741D9] flex items-center justify-center mx-auto mb-3">
          <Landmark className="w-5 h-5" />
        </div>
        <p className="text-[14px] font-semibold text-[#1A1D29]">
          Financials Google Sheet not connected
        </p>
        <p className="text-[12.5px] text-[#8A94A6] mt-1 max-w-md mx-auto">
          Unable to load tabs from the Financials sheet. Check sharing settings or{" "}
          <code className="font-mono text-[11.5px] text-[#3B5BDB]">
            FINANCIALS_SHEET_ID
          </code>
          .
        </p>
      </div>
    );
  }

  const salaryScopeLabel =
    salaryScope === "janitha"
      ? "Janitha"
      : salaryScope === "vindya"
      ? "Vindya"
      : "Household";

  const SortIcon = ({ active, dir }: { active: boolean; dir: SortDir }) =>
    active ? (
      dir === "desc" ? (
        <ArrowDown className="w-3 h-3" />
      ) : (
        <ArrowUp className="w-3 h-3" />
      )
    ) : (
      <ArrowUpDown className="w-2.5 h-2.5 opacity-45" />
    );

  return (
    <div className="space-y-4">
      {/* Section Sub-Header with Sub-Views + Salary Scope Toggle */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#F3F0FF] text-[#6741D9] px-2.5 py-1 text-[11.5px] font-semibold">
            <Landmark className="w-3.5 h-3.5" />
            Financials
          </span>

          <nav
            aria-label="Financials sub-views"
            className="inline-flex items-center bg-white p-0.5 rounded-[8px] border border-[#ECEEF5]"
          >
            {(
              [
                { id: "overview", label: "Overview", icon: LayoutDashboard },
                { id: "income", label: "Income & Salary", icon: Coins },
                { id: "networth", label: "Net Worth", icon: PieChartIcon },
                { id: "fire", label: "Monthly FIRE", icon: Flame },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = subView === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubView(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11.5px] font-semibold transition-all ${
                    active
                      ? "bg-[#F3F0FF] text-[#6741D9]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Salary Scope Toggle */}
          <div
            className="inline-flex items-center bg-white p-0.5 rounded-[8px] border border-[#ECEEF5]"
            title="Filter Active Salary scope"
          >
            {(
              [
                { id: "household", label: "Household" },
                { id: "janitha", label: "Janitha" },
                { id: "vindya", label: "Vindya" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSalaryScope(opt.id)}
                className={`px-2 py-0.5 rounded-[6px] text-[11px] font-semibold transition-all ${
                  salaryScope === opt.id
                    ? "bg-[#EEF2FF] text-[#3B5BDB]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <a
            href={FINANCIALS_SHEET_VIEW_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] border border-[#ECEEF5] bg-white text-[11.5px] font-medium text-[#5A6478] hover:text-[#3B5BDB] hover:bg-[#F9FAFD] transition-colors"
            title="Open Financials Google Sheet"
          >
            Open Sheet
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Row 1: 5 Hero KPI Cards (Net Worth, Passive, Other Income, Salary, Total Inflow) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <KpiCard
          label={`Net Worth · ${kpis.latestCapitalLabel}`}
          value={
            kpis.latestNetWorth > 0
              ? formatLKR(kpis.latestNetWorth, compact)
              : "No data"
          }
          deltaText={
            kpis.capitalMonthCount > 0 && kpis.netWorthChange !== 0
              ? formatPct(kpis.netWorthChangePct)
              : undefined
          }
          deltaPositive={kpis.netWorthChange >= 0}
          subtitle={
            kpis.capitalMonthCount > 0
              ? `${formatSignedLKR(kpis.netWorthChange, compact)} · ${kpis.capitalMonthCount} mos`
              : "Tracked from Dec '24"
          }
          tone="cobalt"
          icon={<Landmark className="w-5 h-5" />}
        />

        <KpiCard
          label="Passive Income"
          value={formatLKR(kpis.totalPassive, compact)}
          deltaText={`${formatLKR(kpis.avgMonthlyPassive, true)}/mo`}
          deltaPositive={true}
          subtitle={
            kpis.bestPassiveMonth
              ? `Peak ${formatLKR(kpis.bestPassiveMonth.amount, compact)} (${kpis.bestPassiveMonth.label})`
              : `${kpis.passiveMonthCount} active months`
          }
          tone="mint"
          icon={<Coins className="w-5 h-5" />}
        />

        <KpiCard
          label="Other Income"
          value={formatLKR(kpis.totalOtherIncome, compact)}
          deltaText={
            kpis.totalOtherIncomeUsd > 0
              ? formatUSD(kpis.totalOtherIncomeUsd, compact)
              : undefined
          }
          deltaPositive={true}
          subtitle={
            kpis.otherIncomeMonthCount > 0
              ? `Severance & one-off · ${kpis.otherIncomeMonthCount} ${kpis.otherIncomeMonthCount === 1 ? "entry" : "entries"}`
              : "No one-off income in scope"
          }
          tone="coral"
          icon={<Gift className="w-5 h-5" />}
        />

        <KpiCard
          label={`Active Salary · ${salaryScopeLabel}`}
          value={formatLKR(kpis.totalSalaryLkr, compact)}
          deltaText={formatUSD(kpis.totalSalaryUsd, compact)}
          deltaPositive={true}
          subtitle={`Avg ${formatLKR(kpis.avgMonthlySalaryLkr, compact)}/mo (${formatUSD(kpis.avgMonthlySalaryUsd, false)})`}
          tone="amber"
          icon={<Briefcase className="w-5 h-5" />}
        />

        <KpiCard
          label={`Total Inflow · ${salaryScopeLabel}`}
          value={formatLKR(kpis.totalCombinedIncome, compact)}
          deltaText={`${kpis.passiveSharePct.toFixed(1)}% passive`}
          deltaPositive={true}
          subtitle={
            kpis.totalOtherIncome > 0
              ? `Passive ${formatLKR(kpis.totalPassive, compact)} · Other ${formatLKR(kpis.totalOtherIncome, compact)}`
              : `Passive ${formatLKR(kpis.totalPassive, compact)} · Salary ${formatLKR(kpis.totalSalaryLkr, compact)}`
          }
          tone="violet"
          icon={<Wallet className="w-5 h-5" />}
        />
      </section>

      {/* ==================== OVERVIEW SUB-VIEW ==================== */}
      {subView === "overview" && (
        <>
          {/* Row 2: Net Worth Trajectory (8 cols) + Asset Allocation Donut (4 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 beta-card p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[14px] font-bold text-[#1A1D29]">
                    Net Worth Trajectory
                  </h2>
                  <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                    Monthly total capital across NDB, Commercial, CAL UT, Treasury Bills, CSE Stocks &amp; NDB Wealth
                  </p>
                </div>
                {kpis.capitalMonthCount > 0 && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#E6FCF5] text-[#0CA678] px-2 py-0.5 text-[11px] font-semibold tabular-nums">
                    <TrendingUp className="w-3 h-3" />
                    {formatSignedLKR(kpis.netWorthChange, compact)}
                  </span>
                )}
              </div>

              {capitalSeries.length === 0 ? (
                <div className="h-[260px] flex items-center justify-center text-center text-[12.5px] text-[#8A94A6]">
                  Net Worth snapshots are tracked starting December 2024 (FY 24/25 onwards). Switch to All-Time or FY 24/25+ to view.
                </div>
              ) : (
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <ComposedChart
                      data={capitalSeries}
                      margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#3B5BDB" stopOpacity={0.22} />
                          <stop offset="95%" stopColor="#3B5BDB" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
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
                        tickFormatter={formatAxisLKR}
                        tick={{ fontSize: 11, fill: "#8A94A6" }}
                        axisLine={false}
                        tickLine={false}
                        width={52}
                        domain={["auto", "auto"]}
                      />
                      <Tooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const p = payload[0].payload as (typeof capitalSeries)[number];
                          return (
                            <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                              <div className="font-bold text-[#1A1D29] border-b border-[#F0F2F7] pb-1">
                                {p.label}
                              </div>
                              <div className="flex justify-between gap-4">
                                <span className="text-[#5A6478]">Net Worth</span>
                                <span className="font-bold text-[#3B5BDB] tabular-nums">
                                  {formatLKR(p.totalNetWorth, false)}
                                </span>
                              </div>
                              {p.momChange !== 0 && (
                                <div className="flex justify-between gap-4">
                                  <span className="text-[#5A6478]">MoM Change</span>
                                  <span
                                    className={`font-semibold tabular-nums ${
                                      p.momChange >= 0
                                        ? "text-[#0CA678]"
                                        : "text-[#E03131]"
                                    }`}
                                  >
                                    {formatSignedLKR(p.momChange, compact)} (
                                    {formatPct(p.momChangePct)})
                                  </span>
                                </div>
                              )}
                              <div className="pt-1 border-t border-[#F0F2F7] space-y-0.5 text-[11px] text-[#5A6478]">
                                <div className="flex justify-between">
                                  <span>NDB Bank</span>
                                  <span className="tabular-nums">{formatLKR(p.ndbTotal, true)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>Stock Market</span>
                                  <span className="tabular-nums">{formatLKR(p.stockMarket, true)}</span>
                                </div>
                                <div className="flex justify-between">
                                  <span>CAL UT + T-Bills</span>
                                  <span className="tabular-nums">
                                    {formatLKR(p.calUt + p.treasuryBills, true)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="totalNetWorth"
                        name="Net Worth"
                        stroke="#3B5BDB"
                        strokeWidth={2.5}
                        fill="url(#nwGrad)"
                        dot={{ r: 3, fill: "#3B5BDB", strokeWidth: 0 }}
                        activeDot={{ r: 5 }}
                      />
                    </ComposedChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Asset Allocation Donut */}
            <div className="lg:col-span-4 beta-card p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-[14px] font-bold text-[#1A1D29]">
                  Asset Allocation
                </h2>
                <p className="text-[11.5px] text-[#8A94A6]">
                  Latest snapshot · {kpis.latestCapitalLabel}
                </p>

                {allocationSlices.length === 0 ? (
                  <div className="h-[180px] flex items-center justify-center text-[12px] text-[#8A94A6]">
                    No capital snapshot in this FY
                  </div>
                ) : (
                  <div className="h-[168px] relative mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={allocationSlices}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          innerRadius={50}
                          outerRadius={72}
                          paddingAngle={2}
                          strokeWidth={0}
                        >
                          {allocationSlices.map((s) => (
                            <Cell key={s.key} fill={s.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          formatter={(val) => formatLKR(Number(val), false)}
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
                      <span className="text-[10px] font-medium text-[#8A94A6]">
                        Total
                      </span>
                      <span className="text-[15px] font-bold text-[#1A1D29] tabular-nums">
                        {formatLKR(kpis.latestNetWorth, true)}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-2 pt-2.5 border-t border-[#F0F2F7] space-y-1.5 max-h-[145px] overflow-y-auto pr-1">
                {allocationSlices.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between gap-2 text-[11.5px]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#5A6478] truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-semibold text-[#1A1D29] tabular-nums shrink-0">
                      {formatLKR(s.value, compact)}{" "}
                      <span className="text-[#8A94A6] font-normal">
                        ({s.pct.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Row 3: Monthly Combined Income (8 cols) + Passive Source Mix (4 cols) */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-8 beta-card p-5">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <h2 className="text-[14px] font-bold text-[#1A1D29]">
                    Monthly Inflow · Passive vs Active Salary ({salaryScopeLabel})
                  </h2>
                  <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                    Stacked LKR monthly passive income, severance/other income, and active salary
                  </p>
                </div>
              </div>

              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={incomeSeries}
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
                      tickFormatter={formatAxisLKR}
                      tick={{ fontSize: 11, fill: "#8A94A6" }}
                      axisLine={false}
                      tickLine={false}
                      width={50}
                    />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const p = payload[0].payload as (typeof incomeSeries)[number];
                        return (
                          <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                            <div className="font-bold text-[#1A1D29] border-b border-[#F0F2F7] pb-1">
                              {p.label}
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-[#5A6478]">Passive Income</span>
                              <span className="font-semibold text-[#0CA678] tabular-nums">
                                {formatLKR(p.totalPassive, false)}
                              </span>
                            </div>
                            {p.severanceOther > 0 && (
                              <div className="flex justify-between gap-4">
                                <span className="text-[#5A6478]">Severance / Other</span>
                                <span className="font-semibold text-[#E64980] tabular-nums">
                                  {formatLKR(p.severanceOther, false)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between gap-4">
                              <span className="text-[#5A6478]">
                                Salary ({salaryScopeLabel})
                              </span>
                              <span className="font-semibold text-[#3B5BDB] tabular-nums">
                                {formatLKR(p.activeSalaryLkr, false)}
                              </span>
                            </div>
                            <div className="flex justify-between gap-4 pt-1 border-t border-[#F0F2F7]">
                              <span className="font-semibold text-[#1A1D29]">Total</span>
                              <span className="font-bold text-[#1A1D29] tabular-nums">
                                {formatLKR(p.combinedIncomeLkr, false)}
                              </span>
                            </div>
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="totalPassive"
                      stackId="inc"
                      name="Passive Income"
                      fill="#20C997"
                      maxBarSize={28}
                    />
                    <Bar
                      dataKey="severanceOther"
                      stackId="inc"
                      name="Severance / Other"
                      fill="#E64980"
                      maxBarSize={28}
                    />
                    <Bar
                      dataKey="activeSalaryLkr"
                      stackId="inc"
                      name="Active Salary"
                      fill="#3B5BDB"
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                  Passive / Investment
                </span>
                {kpis.totalOtherIncome > 0 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#E64980]" />
                    Other Income (Severance)
                  </span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#3B5BDB]" />
                  Active Salary ({salaryScopeLabel})
                </span>
              </div>
            </div>

            {/* Passive Income Source Breakdown */}
            <div className="lg:col-span-4 beta-card p-5 flex flex-col justify-between">
              <div>
                <h2 className="text-[14px] font-bold text-[#1A1D29]">
                  Passive Income Mix
                </h2>
                <p className="text-[11.5px] text-[#8A94A6]">
                  Investment streams only (excludes Other Income)
                </p>

                <div className="h-[168px] relative mt-2">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={passiveSourceSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={72}
                        paddingAngle={2}
                        strokeWidth={0}
                      >
                        {passiveSourceSlices.map((s) => (
                          <Cell key={s.key} fill={s.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(val) => formatLKR(Number(val), false)}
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
                    <span className="text-[10px] font-medium text-[#8A94A6]">
                      Passive
                    </span>
                    <span className="text-[15px] font-bold text-[#1A1D29] tabular-nums">
                      {formatLKR(kpis.totalPassive, true)}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2.5 border-t border-[#F0F2F7] space-y-1.5 max-h-[145px] overflow-y-auto pr-1">
                {passiveSourceSlices.map((s) => (
                  <div
                    key={s.key}
                    className="flex items-center justify-between gap-2 text-[11.5px]"
                  >
                    <span className="inline-flex items-center gap-1.5 text-[#5A6478] truncate">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span className="truncate">{s.name}</span>
                    </span>
                    <span className="font-semibold text-[#1A1D29] tabular-nums shrink-0">
                      {formatLKR(s.value, compact)}{" "}
                      <span className="text-[#8A94A6] font-normal">
                        ({s.pct.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* ==================== INCOME & SALARY SUB-VIEW ==================== */}
      {subView === "income" && (
        <>
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Passive Income Stacked by Source */}
            <div className="lg:col-span-7 beta-card p-5">
              <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
                <div>
                  <h2 className="text-[14px] font-bold text-[#1A1D29]">
                    Monthly Passive Income by Source
                  </h2>
                  <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                    LKR FDs, CAL UT, T-Bills, USD FDs, Dividends, NDB Wealth &amp; Stocks
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 bg-[#F6F7FB] px-2 py-1 rounded-[7px] border border-[#ECEEF5] focus-within:border-[#3B5BDB] focus-within:bg-white transition-colors">
                  <span
                    className="w-3.5 border-t-2 border-dashed border-[#1A1D29] shrink-0"
                    aria-hidden="true"
                  />
                  <span className="text-[11px] font-semibold text-[#5A6478] shrink-0">
                    Baseline
                  </span>
                  <span className="text-[10.5px] font-medium text-[#8A94A6] shrink-0">
                    LKR
                  </span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={passiveBaselineInput}
                    onChange={(e) => handlePassiveBaselineChange(e.target.value)}
                    onBlur={handlePassiveBaselineBlur}
                    placeholder="400,000"
                    aria-label="Monthly passive income baseline in LKR"
                    className="w-[78px] bg-transparent text-[11.5px] font-semibold text-[#1A1D29] tabular-nums text-right focus:outline-none placeholder:text-[#8A94A6]/70"
                  />
                  {passiveBaselineInput && (
                    <button
                      type="button"
                      onClick={() => handlePassiveBaselineChange("")}
                      aria-label="Clear baseline"
                      title="Clear baseline"
                      className="text-[11px] leading-none text-[#8A94A6] hover:text-[#1A1D29] px-0.5"
                    >
                      ×
                    </button>
                  )}
                </label>
              </div>
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={incomeSeries}
                    margin={{ top: 14, right: 8, left: 0, bottom: 4 }}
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
                      tickFormatter={formatAxisLKR}
                      tick={{ fontSize: 11, fill: "#8A94A6" }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                      domain={
                        passiveBaseline !== null
                          ? [
                              0,
                              (dataMax: number) =>
                                Math.max(dataMax, passiveBaseline * 1.08),
                            ]
                          : [0, "auto"]
                      }
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        formatLKR(Number(val), false),
                        String(name),
                      ]}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #ECEEF5",
                        boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="lkrFd" stackId="p" name="LKR FDs" fill="#3B5BDB" maxBarSize={26} />
                    <Bar dataKey="calUt" stackId="p" name="CAL UT" fill="#20C997" maxBarSize={26} />
                    <Bar dataKey="tBill" stackId="p" name="T-Bills" fill="#F59F00" maxBarSize={26} />
                    <Bar dataKey="usdFd" stackId="p" name="USD FDs" fill="#7950F2" maxBarSize={26} />
                    <Bar dataKey="dividends" stackId="p" name="Dividends" fill="#15AABF" maxBarSize={26} />
                    <Bar dataKey="ndbWealth" stackId="p" name="NDB Wealth" fill="#FD7E14" maxBarSize={26} />
                    <Bar dataKey="stockMarket" stackId="p" name="Stocks" fill="#FA5252" maxBarSize={26} />
                    {passiveBaseline !== null && (
                      <ReferenceLine
                        y={passiveBaseline}
                        stroke="#1A1D29"
                        strokeWidth={1.5}
                        strokeDasharray="6 4"
                        ifOverflow="extendDomain"
                        label={{
                          value: `Baseline ${formatLKR(passiveBaseline, compact)}`,
                          position: "insideTopRight",
                          fill: "#1A1D29",
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Active Salary Trend (LKR / USD toggle) */}
            <div className="lg:col-span-5 beta-card p-5">
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-[14px] font-bold text-[#1A1D29]">
                    Active Salary Trend
                  </h2>
                  <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                    {salaryScope === "household"
                      ? "Janitha & Vindya monthly salaries"
                      : `${salaryScopeLabel} monthly salary`}
                  </p>
                </div>
                <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[7px] border border-[#ECEEF5]">
                  {(["LKR", "USD"] as const).map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setSalaryCurrency(cur)}
                      className={`px-2 py-0.5 rounded-[5px] text-[11px] font-semibold transition-all ${
                        salaryCurrency === cur
                          ? "bg-white text-[#3B5BDB] shadow-[0_1px_2px_rgba(24,39,75,0.08)]"
                          : "text-[#8A94A6] hover:text-[#1A1D29]"
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart
                    data={incomeSeries}
                    margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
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
                      tickFormatter={(v) =>
                        salaryCurrency === "LKR"
                          ? formatAxisLKR(v)
                          : `$${v >= 1000 ? `${(v / 1000).toFixed(1)}K` : v}`
                      }
                      tick={{ fontSize: 11, fill: "#8A94A6" }}
                      axisLine={false}
                      tickLine={false}
                      width={48}
                    />
                    <Tooltip
                      formatter={(val, name) => [
                        salaryCurrency === "LKR"
                          ? formatLKR(Number(val), false)
                          : formatUSD(Number(val), false),
                        String(name),
                      ]}
                      contentStyle={{
                        borderRadius: "10px",
                        border: "1px solid #ECEEF5",
                        boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                        fontSize: "12px",
                      }}
                    />
                    {(salaryScope === "household" || salaryScope === "janitha") && (
                      <Bar
                        dataKey={
                          salaryCurrency === "LKR"
                            ? "salaryJanithaLkr"
                            : "salaryJanithaUsd"
                        }
                        stackId="sal"
                        name="Janitha"
                        fill="#3B5BDB"
                        maxBarSize={24}
                      />
                    )}
                    {(salaryScope === "household" || salaryScope === "vindya") && (
                      <Bar
                        dataKey={
                          salaryCurrency === "LKR"
                            ? "salaryVindyaLkr"
                            : "salaryVindyaUsd"
                        }
                        stackId="sal"
                        name="Vindya"
                        fill="#F59F00"
                        radius={[4, 4, 0, 0]}
                        maxBarSize={24}
                      />
                    )}
                    {salaryScope === "household" && (
                      <Line
                        type="monotone"
                        dataKey={
                          salaryCurrency === "LKR"
                            ? "salaryTotalLkr"
                            : "salaryTotalUsd"
                        }
                        name="Combined"
                        stroke="#1A1D29"
                        strokeWidth={1.8}
                        dot={false}
                      />
                    )}
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Monthly Income Ledger Table */}
          <section className="beta-card overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#F0F2F7] flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[14px] font-bold text-[#1A1D29]">
                  Monthly Income Ledger
                </h2>
                <p className="text-[11.5px] text-[#8A94A6]">
                  All passive streams, severance/other income, and {salaryScopeLabel} salary
                </p>
              </div>
              <span className="text-[11.5px] text-[#8A94A6] tabular-nums">
                {sortedIncome.length} months
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-[12px] border-collapse">
                <thead>
                  <tr className="bg-[#F9FAFD] border-b border-[#ECEEF5] text-[10.5px] font-semibold uppercase tracking-wider text-[#8A94A6]">
                    {(
                      [
                        { key: "yearMonth", label: "Month", align: "left" },
                        { key: "lkrFd", label: "LKR FD", align: "right" },
                        { key: "usdFd", label: "USD FD", align: "right" },
                        { key: "calUt", label: "CAL UT", align: "right" },
                        { key: "tBill", label: "T-Bills", align: "right" },
                        { key: "dividends", label: "Dividends", align: "right" },
                        { key: "totalPassive", label: "Passive", align: "right" },
                        { key: "severanceOther", label: "Other Income", align: "right" },
                        {
                          key: "activeSalaryLkr",
                          label: `Salary (${salaryScopeLabel})`,
                          align: "right",
                        },
                        { key: "combinedIncomeLkr", label: "Total Inflow", align: "right" },
                      ] as const
                    ).map((col) => (
                      <th
                        key={col.key}
                        onClick={() => toggleIncSort(col.key)}
                        className={`px-3 py-2.5 cursor-pointer select-none hover:text-[#1A1D29] ${
                          col.align === "left" ? "text-left" : "text-right"
                        } ${incSortKey === col.key ? "text-[#3B5BDB]" : ""}`}
                      >
                        <span
                          className={`inline-flex items-center gap-1 ${
                            col.align === "right" ? "justify-end" : ""
                          }`}
                        >
                          {col.label}
                          <SortIcon
                            active={incSortKey === col.key}
                            dir={incSortDir}
                          />
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F0F2F7]">
                  {sortedIncome.map((m) => (
                    <tr
                      key={m.yearMonth}
                      className="hover:bg-[#F9FAFD] transition-colors"
                    >
                      <td className="px-3 py-2 font-semibold text-[#1A1D29] whitespace-nowrap">
                        {m.label}
                      </td>
                      <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                        {m.lkrFd > 0 ? formatLKR(m.lkrFd, compact) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                        {m.usdFd > 0 ? formatLKR(m.usdFd, compact) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                        {m.calUt > 0 ? formatLKR(m.calUt, compact) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                        {m.tBill > 0 ? formatLKR(m.tBill, compact) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                        {m.dividends > 0 ? formatLKR(m.dividends, compact) : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-[#0CA678] tabular-nums whitespace-nowrap">
                        {formatLKR(m.totalPassive, compact)}
                      </td>
                      <td className="px-3 py-2 text-right text-[#E64980] font-medium tabular-nums whitespace-nowrap">
                        {m.severanceOther > 0
                          ? formatLKR(m.severanceOther, compact)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right text-[#3B5BDB] font-semibold tabular-nums whitespace-nowrap">
                        {m.activeSalaryLkr > 0
                          ? formatLKR(m.activeSalaryLkr, compact)
                          : "—"}
                      </td>
                      <td className="px-3 py-2 text-right font-bold text-[#1A1D29] tabular-nums whitespace-nowrap">
                        {formatLKR(m.combinedIncomeLkr, compact)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-[#F6F7FB] border-t border-[#ECEEF5] font-bold text-[#1A1D29]">
                    <td className="px-3 py-2.5">Total ({sortedIncome.length})</td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(
                        incomeSeries.reduce((s, m) => s + m.lkrFd, 0),
                        compact
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(
                        incomeSeries.reduce((s, m) => s + m.usdFd, 0),
                        compact
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(
                        incomeSeries.reduce((s, m) => s + m.calUt, 0),
                        compact
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(
                        incomeSeries.reduce((s, m) => s + m.tBill, 0),
                        compact
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(
                        incomeSeries.reduce((s, m) => s + m.dividends, 0),
                        compact
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#0CA678] tabular-nums whitespace-nowrap">
                      {formatLKR(kpis.totalPassive, compact)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#E64980] tabular-nums whitespace-nowrap">
                      {formatLKR(kpis.totalOtherIncome, compact)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-[#3B5BDB] tabular-nums whitespace-nowrap">
                      {formatLKR(kpis.totalSalaryLkr, compact)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                      {formatLKR(kpis.totalCombinedIncome, compact)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================== NET WORTH SUB-VIEW ==================== */}
      {subView === "networth" && (
        <>
          {capitalSeries.length === 0 ? (
            <section className="beta-card p-10 text-center text-[12.5px] text-[#8A94A6]">
              No Net Worth snapshots in this FY. Switch to All-Time or FY 24/25+.
            </section>
          ) : (
            <>
              {/* Row 1: Asset Class Evolution (8 cols) + Asset Allocation Donut (4 cols) */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 beta-card p-5">
                  <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                    <div>
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Asset Class Evolution
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        {nwEvolutionMode === "lkr"
                          ? "Stacked capital balances across NDB Bank, CAL UT, Stock Market, T-Bills, NDB Wealth & Commercial"
                          : "100% stacked portfolio weight shift across asset classes over time"}
                      </p>
                    </div>
                    <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[7px] border border-[#ECEEF5]">
                      {(
                        [
                          { id: "lkr", label: "LKR" },
                          { id: "pct", label: "% Share" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setNwEvolutionMode(opt.id)}
                          className={`px-2.5 py-1 rounded-[5px] text-[11px] font-semibold transition-all ${
                            nwEvolutionMode === opt.id
                              ? "bg-white text-[#3B5BDB] shadow-[0_1px_2px_rgba(24,39,75,0.08)]"
                              : "text-[#8A94A6] hover:text-[#1A1D29]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={capitalSeries}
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
                          domain={nwEvolutionMode === "pct" ? [0, 100] : undefined}
                          tickFormatter={(v) =>
                            nwEvolutionMode === "pct"
                              ? `${Math.round(Number(v))}%`
                              : formatAxisLKR(Number(v))
                          }
                          tick={{ fontSize: 11, fill: "#8A94A6" }}
                          axisLine={false}
                          tickLine={false}
                          width={52}
                        />
                        <Tooltip
                          formatter={(val, name) => [
                            nwEvolutionMode === "pct"
                              ? `${Number(val).toFixed(1)}%`
                              : formatLKR(Number(val), false),
                            String(name),
                          ]}
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #ECEEF5",
                            boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                            fontSize: "12px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey={nwEvolutionMode === "pct" ? "ndbPct" : "ndbTotal"}
                          stackId="nw"
                          name="NDB Bank"
                          stroke="#3B5BDB"
                          fill="#3B5BDB"
                          fillOpacity={0.78}
                        />
                        <Area
                          type="monotone"
                          dataKey={nwEvolutionMode === "pct" ? "calUtPct" : "calUt"}
                          stackId="nw"
                          name="CAL UT"
                          stroke="#15AABF"
                          fill="#15AABF"
                          fillOpacity={0.78}
                        />
                        <Area
                          type="monotone"
                          dataKey={
                            nwEvolutionMode === "pct"
                              ? "stockMarketPct"
                              : "stockMarket"
                          }
                          stackId="nw"
                          name="Stock Market"
                          stroke="#20C997"
                          fill="#20C997"
                          fillOpacity={0.78}
                        />
                        <Area
                          type="monotone"
                          dataKey={
                            nwEvolutionMode === "pct"
                              ? "treasuryBillsPct"
                              : "treasuryBills"
                          }
                          stackId="nw"
                          name="Treasury Bills"
                          stroke="#F59F00"
                          fill="#F59F00"
                          fillOpacity={0.78}
                        />
                        <Area
                          type="monotone"
                          dataKey={
                            nwEvolutionMode === "pct" ? "commercialPct" : "commercial"
                          }
                          stackId="nw"
                          name="Commercial Bank"
                          stroke="#868E96"
                          fill="#868E96"
                          fillOpacity={0.78}
                        />
                        <Area
                          type="monotone"
                          dataKey={
                            nwEvolutionMode === "pct" ? "ndbWealthPct" : "ndbWealth"
                          }
                          stackId="nw"
                          name="NDB Wealth"
                          stroke="#FD7E14"
                          fill="#FD7E14"
                          fillOpacity={0.78}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                    {[
                      { label: "NDB Bank", color: "#3B5BDB" },
                      { label: "CAL UT", color: "#15AABF" },
                      { label: "Stock Market", color: "#20C997" },
                      { label: "Treasury Bills", color: "#F59F00" },
                      { label: "Commercial Bank", color: "#868E96" },
                      { label: "NDB Wealth", color: "#FD7E14" },
                    ].map((item) => (
                      <span
                        key={item.label}
                        className="inline-flex items-center gap-1.5"
                      >
                        <span
                          className="w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: item.color }}
                        />
                        {item.label}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Allocation Donut with Account / Category Toggle */}
                <div className="lg:col-span-4 beta-card p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h2 className="text-[14px] font-bold text-[#1A1D29]">
                          Current Allocation
                        </h2>
                        <p className="text-[11.5px] text-[#8A94A6]">
                          Latest · {kpis.latestCapitalLabel}
                        </p>
                      </div>
                      <div className="inline-flex items-center bg-[#F6F7FB] p-0.5 rounded-[7px] border border-[#ECEEF5]">
                        {(
                          [
                            { id: "institution", label: "Account" },
                            { id: "category", label: "Category" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setNwAllocView(opt.id)}
                            className={`px-2 py-0.5 rounded-[5px] text-[10.5px] font-semibold transition-all ${
                              nwAllocView === opt.id
                                ? "bg-white text-[#3B5BDB] shadow-[0_1px_2px_rgba(24,39,75,0.08)]"
                                : "text-[#8A94A6] hover:text-[#1A1D29]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="h-[175px] relative mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={activeNwAllocSlices}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={75}
                            paddingAngle={2}
                            strokeWidth={0}
                          >
                            {activeNwAllocSlices.map((s) => (
                              <Cell key={s.key} fill={s.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => formatLKR(Number(val), false)}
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
                        <span className="text-[10px] font-medium text-[#8A94A6]">
                          Net Worth
                        </span>
                        <span className="text-[15px] font-bold text-[#1A1D29] tabular-nums">
                          {formatLKR(kpis.latestNetWorth, true)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-2.5 border-t border-[#F0F2F7] space-y-1.5 max-h-[165px] overflow-y-auto pr-1">
                    {activeNwAllocSlices.map((s) => (
                      <div
                        key={s.key}
                        className="flex items-center justify-between gap-2 text-[11.5px]"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[#5A6478] truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="font-semibold text-[#1A1D29] tabular-nums shrink-0">
                          {formatLKR(s.value, compact)}{" "}
                          <span className="text-[#8A94A6] font-normal">
                            ({s.pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>

              {/* Row 2: Monthly Net Worth Velocity (7 cols) + Growth Attribution by Asset (5 cols) */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 beta-card p-5">
                  <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                    <div>
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Monthly Net Worth Growth (MoM)
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        Month-over-month LKR net worth delta with 3-month rolling average
                      </p>
                    </div>
                    {netWorthStats.totalMomMonths > 0 && (
                      <div className="flex items-center gap-2 text-[11px]">
                        <span className="px-2 py-0.5 rounded-full bg-[#F6F7FB] border border-[#ECEEF5] text-[#5A6478] font-medium tabular-nums">
                          Avg {formatSignedLKR(netWorthStats.avgMomChange, true)}/mo
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-[#E6FCF5] text-[#0CA678] font-semibold tabular-nums">
                          {netWorthStats.positiveMomMonths}/{netWorthStats.totalMomMonths} up
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="h-[265px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={capitalSeries}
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
                          tickFormatter={formatAxisLKR}
                          tick={{ fontSize: 11, fill: "#8A94A6" }}
                          axisLine={false}
                          tickLine={false}
                          width={52}
                        />
                        <ReferenceLine y={0} stroke="#CBD5E1" strokeWidth={1} />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const p = payload[0].payload as (typeof capitalSeries)[number];
                            return (
                              <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                                <div className="font-bold text-[#1A1D29] border-b border-[#F0F2F7] pb-1">
                                  {p.label}
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-[#5A6478]">MoM Change</span>
                                  <span
                                    className={`font-bold tabular-nums ${
                                      p.momChange >= 0
                                        ? "text-[#0CA678]"
                                        : "text-[#E03131]"
                                    }`}
                                  >
                                    {formatSignedLKR(p.momChange, false)} (
                                    {formatPct(p.momChangePct)})
                                  </span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-[#5A6478]">3M Rolling Avg</span>
                                  <span className="font-semibold text-[#1A1D29] tabular-nums">
                                    {formatSignedLKR(p.rolling3mMomAvg, compact)}
                                  </span>
                                </div>
                                <div className="flex justify-between gap-4 pt-1 border-t border-[#F0F2F7] text-[11px] text-[#5A6478]">
                                  <span>Ending Net Worth</span>
                                  <span className="tabular-nums font-medium text-[#1A1D29]">
                                    {formatLKR(p.totalNetWorth, true)}
                                  </span>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="momChange"
                          name="MoM Change"
                          radius={[4, 4, 4, 4]}
                          maxBarSize={26}
                        >
                          {capitalSeries.map((c) => (
                            <Cell
                              key={c.yearMonth}
                              fill={c.momChange >= 0 ? "#20C997" : "#FA5252"}
                            />
                          ))}
                        </Bar>
                        <Line
                          type="monotone"
                          dataKey="rolling3mMomAvg"
                          name="3M Rolling Avg"
                          stroke="#1A1D29"
                          strokeWidth={2}
                          strokeDasharray="4 3"
                          dot={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center justify-between gap-3 flex-wrap text-[11.5px] text-[#5A6478]">
                    <div className="flex items-center gap-4">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                        Gain
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-sm bg-[#FA5252]" />
                        Drawdown
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="w-4 h-0.5 border-t-2 border-dashed border-[#1A1D29]" />
                        3M Rolling Avg
                      </span>
                    </div>
                    {netWorthStats.bestMomMonth && (
                      <span className="text-[11px] text-[#8A94A6] tabular-nums">
                        Best:{" "}
                        <strong className="text-[#0CA678]">
                          {formatSignedLKR(netWorthStats.bestMomMonth.amount, true)}
                        </strong>{" "}
                        ({netWorthStats.bestMomMonth.label})
                      </span>
                    )}
                  </div>
                </div>

                {/* Growth Attribution by Asset */}
                <div className="lg:col-span-5 beta-card p-5 flex flex-col justify-between">
                  <div>
                    <div className="mb-4">
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Period Growth Attribution
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        {netWorthStats.baseCapitalLabel
                          ? `Net change by asset class (${netWorthStats.baseCapitalLabel} → ${kpis.latestCapitalLabel})`
                          : "Net change by asset class across selected period"}
                      </p>
                    </div>

                    {assetContributions.length === 0 ? (
                      <div className="h-[240px] flex items-center justify-center text-[12px] text-[#8A94A6]">
                        Need at least 2 snapshots to compare period growth.
                      </div>
                    ) : (
                      <div className="space-y-3.5">
                        {assetContributions.map((item) => {
                          const widthPct =
                            maxAssetAbsDelta > 0
                              ? Math.max(
                                  4,
                                  (Math.abs(item.delta) / maxAssetAbsDelta) * 100
                                )
                              : 0;
                          const isPos = item.delta >= 0;
                          return (
                            <div key={item.key} className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-[12px]">
                                <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A1D29] truncate">
                                  <span
                                    className="w-2 h-2 rounded-full shrink-0"
                                    style={{ backgroundColor: item.color }}
                                  />
                                  <span className="truncate">{item.name}</span>
                                </span>
                                <span
                                  className={`font-bold tabular-nums shrink-0 ${
                                    isPos ? "text-[#0CA678]" : "text-[#E03131]"
                                  }`}
                                >
                                  {formatSignedLKR(item.delta, compact)}
                                  {item.deltaPct !== null && (
                                    <span className="text-[10.5px] font-medium opacity-80 ml-1">
                                      ({formatPct(item.deltaPct)})
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="h-2 w-full bg-[#F1F3F9] rounded-full overflow-hidden">
                                <div
                                  className="h-full rounded-full transition-all"
                                  style={{
                                    width: `${widthPct}%`,
                                    backgroundColor: isPos
                                      ? item.color
                                      : "#FA5252",
                                  }}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[10.5px] text-[#8A94A6] tabular-nums">
                                <span>Start: {formatLKR(item.startValue, true)}</span>
                                <span>Now: {formatLKR(item.endValue, true)}</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {assetContributions.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-[#F0F2F7] flex items-center justify-between text-[12px]">
                      <span className="font-semibold text-[#5A6478]">
                        Total Period Change
                      </span>
                      <span
                        className={`font-bold tabular-nums ${
                          kpis.netWorthChange >= 0
                            ? "text-[#0CA678]"
                            : "text-[#E03131]"
                        }`}
                      >
                        {formatSignedLKR(kpis.netWorthChange, compact)} (
                        {formatPct(kpis.netWorthChangePct)})
                      </span>
                    </div>
                  )}
                </div>
              </section>

              {/* Row 3: NDB Bank Composition (6 cols) + Annualized Passive Yield on Capital (6 cols) */}
              {(ndbBreakdownSeries.length > 0 || yieldSeries.length > 0) && (
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  {ndbBreakdownSeries.length > 0 && (
                    <div
                      className={`${
                        yieldSeries.length > 0 ? "lg:col-span-6" : "lg:col-span-12"
                      } beta-card p-5`}
                    >
                      <div className="mb-4">
                        <h2 className="text-[14px] font-bold text-[#1A1D29]">
                          NDB Bank Composition
                        </h2>
                        <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                          Breakdown of NDB holdings across USD FDs, LKR FDs &amp; Savings
                        </p>
                      </div>

                      <div className="h-[250px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={ndbBreakdownSeries}
                            margin={{ top: 8, right: 8, left: 0, bottom: 4 }}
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
                              tickFormatter={formatAxisLKR}
                              tick={{ fontSize: 11, fill: "#8A94A6" }}
                              axisLine={false}
                              tickLine={false}
                              width={52}
                            />
                            <Tooltip
                              formatter={(val, name) => [
                                formatLKR(Number(val), false),
                                String(name),
                              ]}
                              contentStyle={{
                                borderRadius: "10px",
                                border: "1px solid #ECEEF5",
                                boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                                fontSize: "12px",
                              }}
                            />
                            <Bar
                              dataKey="ndbUsdFd"
                              stackId="ndb"
                              name="USD FDs"
                              fill="#7950F2"
                              maxBarSize={28}
                            />
                            <Bar
                              dataKey="ndbLkrFd"
                              stackId="ndb"
                              name="LKR FDs"
                              fill="#3B5BDB"
                              maxBarSize={28}
                            />
                            <Bar
                              dataKey="ndbSavings"
                              stackId="ndb"
                              name="Savings"
                              fill="#748FFC"
                              radius={[4, 4, 0, 0]}
                              maxBarSize={28}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#7950F2]" />
                          USD FDs
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#3B5BDB]" />
                          LKR FDs
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#748FFC]" />
                          Savings
                        </span>
                      </div>
                    </div>
                  )}

                  {yieldSeries.length > 0 && (
                    <div
                      className={`${
                        ndbBreakdownSeries.length > 0
                          ? "lg:col-span-6"
                          : "lg:col-span-12"
                      } beta-card p-5`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
                        <div>
                          <h2 className="text-[14px] font-bold text-[#1A1D29]">
                            Implied Annualized Passive Yield
                          </h2>
                          <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                            (Monthly Passive Income × 12) ÷ Net Worth · capital efficiency
                          </p>
                        </div>
                        {netWorthStats.avgAnnualizedYieldPct !== null && (
                          <span className="px-2 py-0.5 rounded-full bg-[#E6FCF5] text-[#0CA678] text-[11px] font-semibold tabular-nums">
                            Avg {netWorthStats.avgAnnualizedYieldPct.toFixed(2)}% p.a.
                          </span>
                        )}
                      </div>

                      <div className="h-[250px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart
                            data={yieldSeries}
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
                              tickFormatter={(v) => `${Number(v).toFixed(0)}%`}
                              tick={{ fontSize: 11, fill: "#8A94A6" }}
                              axisLine={false}
                              tickLine={false}
                              width={40}
                            />
                            {netWorthStats.avgAnnualizedYieldPct !== null && (
                              <ReferenceLine
                                y={netWorthStats.avgAnnualizedYieldPct}
                                stroke="#8A94A6"
                                strokeDasharray="4 4"
                              />
                            )}
                            <Tooltip
                              content={({ active, payload }) => {
                                if (!active || !payload?.length) return null;
                                const p = payload[0].payload as (typeof yieldSeries)[number];
                                return (
                                  <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[205px]">
                                    <div className="font-bold text-[#1A1D29] border-b border-[#F0F2F7] pb-1">
                                      {p.label}
                                    </div>
                                    <div className="flex justify-between gap-4">
                                      <span className="text-[#5A6478]">Annualized Yield</span>
                                      <span className="font-bold text-[#0CA678] tabular-nums">
                                        {p.annualizedYieldPct !== null
                                          ? `${p.annualizedYieldPct.toFixed(2)}%`
                                          : "—"}
                                      </span>
                                    </div>
                                    {p.rolling3mYieldPct !== null && (
                                      <div className="flex justify-between gap-4">
                                        <span className="text-[#5A6478]">3M Rolling Avg</span>
                                        <span className="font-semibold text-[#3B5BDB] tabular-nums">
                                          {p.rolling3mYieldPct.toFixed(2)}%
                                        </span>
                                      </div>
                                    )}
                                    <div className="pt-1 border-t border-[#F0F2F7] space-y-0.5 text-[11px] text-[#5A6478]">
                                      <div className="flex justify-between">
                                        <span>Passive Income</span>
                                        <span className="tabular-nums">
                                          {formatLKR(p.monthlyPassive, true)}
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span>Net Worth</span>
                                        <span className="tabular-nums">
                                          {formatLKR(p.totalNetWorth, true)}
                                        </span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              }}
                            />
                            <Bar
                              dataKey="annualizedYieldPct"
                              name="Monthly Yield (Ann.)"
                              fill="#20C997"
                              fillOpacity={0.35}
                              radius={[4, 4, 0, 0]}
                              maxBarSize={24}
                            />
                            <Line
                              type="monotone"
                              dataKey="rolling3mYieldPct"
                              name="3M Rolling Yield"
                              stroke="#3B5BDB"
                              strokeWidth={2.2}
                              dot={{ r: 3, fill: "#3B5BDB", strokeWidth: 0 }}
                              activeDot={{ r: 5 }}
                            />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>

                      <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]/40" />
                          Monthly Yield (Ann.)
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-3 h-0.5 bg-[#3B5BDB]" />
                          3M Rolling Avg
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-4 h-0.5 border-t-2 border-dashed border-[#8A94A6]" />
                          Period Mean
                        </span>
                      </div>
                    </div>
                  )}
                </section>
              )}
            </>
          )}

          {/* Monthly Capital Ledger */}
          {capitalSeries.length > 0 && (
            <section className="beta-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#F0F2F7] flex items-center justify-between gap-3">
                <div>
                  <h2 className="text-[14px] font-bold text-[#1A1D29]">
                    Monthly Net Worth Ledger
                  </h2>
                  <p className="text-[11.5px] text-[#8A94A6]">
                    Capital balances by institution &amp; month-over-month change
                  </p>
                </div>
                <span className="text-[11.5px] text-[#8A94A6] tabular-nums">
                  {sortedCapital.length} snapshots
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-[12px] border-collapse">
                  <thead>
                    <tr className="bg-[#F9FAFD] border-b border-[#ECEEF5] text-[10.5px] font-semibold uppercase tracking-wider text-[#8A94A6]">
                      {(
                        [
                          { key: "yearMonth", label: "Month", align: "left" },
                          { key: "ndbTotal", label: "NDB Bank", align: "right" },
                          { key: "commercial", label: "Commercial", align: "right" },
                          { key: "calUt", label: "CAL UT", align: "right" },
                          { key: "treasuryBills", label: "T-Bills", align: "right" },
                          { key: "stockMarket", label: "Stock Market", align: "right" },
                          { key: "ndbWealth", label: "NDB Wealth", align: "right" },
                          { key: "totalNetWorth", label: "Net Worth", align: "right" },
                          { key: "momChange", label: "MoM Change", align: "right" },
                        ] as const
                      ).map((col) => (
                        <th
                          key={col.key}
                          onClick={() => toggleCapSort(col.key)}
                          className={`px-3 py-2.5 cursor-pointer select-none hover:text-[#1A1D29] ${
                            col.align === "left" ? "text-left" : "text-right"
                          } ${capSortKey === col.key ? "text-[#3B5BDB]" : ""}`}
                        >
                          <span
                            className={`inline-flex items-center gap-1 ${
                              col.align === "right" ? "justify-end" : ""
                            }`}
                          >
                            {col.label}
                            <SortIcon
                              active={capSortKey === col.key}
                              dir={capSortDir}
                            />
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0F2F7]">
                    {sortedCapital.map((m) => (
                      <tr
                        key={m.yearMonth}
                        className="hover:bg-[#F9FAFD] transition-colors"
                      >
                        <td className="px-3 py-2 font-semibold text-[#1A1D29] whitespace-nowrap">
                          {m.label}
                        </td>
                        <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                          {formatLKR(m.ndbTotal, compact)}
                        </td>
                        <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                          {m.commercial > 0
                            ? formatLKR(m.commercial, compact)
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                          {m.calUt > 0 ? formatLKR(m.calUt, compact) : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                          {m.treasuryBills > 0
                            ? formatLKR(m.treasuryBills, compact)
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-[#0CA678] font-medium tabular-nums whitespace-nowrap">
                          {m.stockMarket > 0
                            ? formatLKR(m.stockMarket, compact)
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                          {m.ndbWealth > 0
                            ? formatLKR(m.ndbWealth, compact)
                            : "—"}
                        </td>
                        <td className="px-3 py-2 text-right font-bold text-[#1A1D29] tabular-nums whitespace-nowrap">
                          {formatLKR(m.totalNetWorth, compact)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right font-semibold tabular-nums whitespace-nowrap ${
                            m.momChange > 0
                              ? "text-[#0CA678]"
                              : m.momChange < 0
                              ? "text-[#E03131]"
                              : "text-[#8A94A6]"
                          }`}
                        >
                          {m.momChange !== 0
                            ? formatSignedLKR(m.momChange, compact)
                            : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}

      {/* ==================== MONTHLY FIRE SUB-VIEW ==================== */}
      {subView === "fire" && (
        <>
          {/* FIRE Controls & Vault Loans Source Bar */}
          <div className="beta-card px-4 py-3 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center justify-center w-7 h-7 rounded-[8px] bg-[#FFF4E6] text-[#D9480F]">
                  <Flame className="w-4 h-4" />
                </span>
                <div>
                  <div className="text-[13px] font-bold text-[#1A1D29] leading-tight">
                    Monthly FIRE Tracker
                  </div>
                  <div className="text-[11px] text-[#8A94A6]">
                    Passive Income vs Fixed Expense + Vehicle Loan + OD Settlements &amp; Interest
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-1.5 bg-[#F6F7FB] px-2.5 py-1 rounded-[7px] border border-[#ECEEF5] focus-within:border-[#3B5BDB] focus-within:bg-white transition-colors">
                <span className="text-[11px] font-semibold text-[#5A6478] shrink-0">
                  Fixed Expense
                </span>
                <span className="text-[10.5px] font-medium text-[#8A94A6] shrink-0">
                  LKR
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={fireFixedExpenseInput}
                  onChange={(e) => handleFireFixedExpenseChange(e.target.value)}
                  onBlur={handleFireFixedExpenseBlur}
                  placeholder="500,000"
                  aria-label="Fixed monthly expense in LKR"
                  className="w-[78px] bg-transparent text-[11.5px] font-semibold text-[#1A1D29] tabular-nums text-right focus:outline-none placeholder:text-[#8A94A6]/70"
                />
                {fireFixedExpense !== DEFAULT_FIXED_MONTHLY_EXPENSE && (
                  <button
                    type="button"
                    onClick={() => handleFireFixedExpenseChange("500,000")}
                    title="Reset to Rs. 500,000"
                    className="text-[10px] font-semibold text-[#3B5BDB] hover:underline pl-1"
                  >
                    Reset
                  </button>
                )}
              </label>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  loansConnected
                    ? "bg-[#E6FCF5] text-[#0CA678]"
                    : "bg-[#FFF8E6] text-[#D97706]"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    loansConnected ? "bg-[#0CA678]" : "bg-[#D97706]"
                  }`}
                />
                {loansConnected
                  ? `Vault Loans · ${fireSummary.activeVehicleLoansCount} active loan${fireSummary.activeVehicleLoansCount === 1 ? "" : "s"}, ${fireSummary.odFacilitiesCount} OD`
                  : "Vault Loans · KV not connected"}
              </span>

              <a
                href="https://financial-dashboard-tau-opal.vercel.app/loans"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-[#EEF2FF] text-[#3B5BDB] text-[11.5px] font-semibold hover:bg-[#E0E7FF] transition-colors"
                title="Manage Vehicle Loans & OD Settlements in Vault"
              >
                Manage Loans
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>

          {!loansConnected && (
            <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-[12px] text-[#92400E] flex items-center justify-between gap-2 flex-wrap">
              <span>
                Upstash KV credentials are not configured in this environment, so Vehicle Loan and OD Settlement amounts are currently Rs. 0. Connect KV to pull live data from Vault Loans.
              </span>
              <span className="font-mono text-[11px] text-[#B45309] shrink-0">
                KV_REST_API_URL + KV_REST_API_READ_ONLY_TOKEN
              </span>
            </div>
          )}

          {fireSummary.months.length === 0 ? (
            <section className="beta-card p-10 text-center text-[12.5px] text-[#8A94A6]">
              No monthly passive income entries found in this period.
            </section>
          ) : (
            <>
              {/* Row 1: 4 Monthly FIRE KPI Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <KpiCard
                  label="FIRE Coverage Ratio"
                  value={`${fireSummary.overallCoveragePct.toFixed(1)}%`}
                  deltaText={`${fireSummary.fireAchievedMonths}/${fireSummary.totalMonths} mos covered`}
                  deltaPositive={fireSummary.overallCoveragePct >= 100}
                  showDeltaArrow={false}
                  subtitle={`vs Fixed ${formatLKR(fireSummary.fixedMonthlyExpense, true)} only: ${fireSummary.overallFixedCoveragePct.toFixed(1)}% (${fireSummary.fixedCoveredMonths}/${fireSummary.totalMonths} mos)`}
                  tone={fireSummary.overallCoveragePct >= 100 ? "mint" : "cobalt"}
                  icon={<Target className="w-5 h-5" />}
                />

                <KpiCard
                  label="Avg Monthly Passive"
                  value={formatLKR(fireSummary.avgMonthlyPassive, compact)}
                  deltaText={`Total ${formatLKR(fireSummary.totalPassive, compact)}`}
                  deltaPositive={true}
                  showDeltaArrow={false}
                  subtitle={
                    fireSummary.bestCoverageMonth
                      ? `Best coverage ${fireSummary.bestCoverageMonth.pct.toFixed(1)}% (${fireSummary.bestCoverageMonth.label})`
                      : `${fireSummary.totalMonths} months in scope`
                  }
                  tone="mint"
                  icon={<Coins className="w-5 h-5" />}
                />

                <KpiCard
                  label="Avg Monthly Obligations"
                  value={formatLKR(fireSummary.avgMonthlyObligations, compact)}
                  deltaText={`Total ${formatLKR(fireSummary.totalObligations, compact)}`}
                  deltaPositive={false}
                  showDeltaArrow={false}
                  subtitle={`Fixed ${formatLKR(fireSummary.totalFixed, compact)} · Loan ${formatLKR(fireSummary.totalVehicleLoan, compact)} · OD ${formatLKR(fireSummary.totalOdTotal, compact)}`}
                  tone="amber"
                  icon={<Receipt className="w-5 h-5" />}
                />

                <KpiCard
                  label="Period FIRE Surplus / Gap"
                  value={formatSignedLKR(fireSummary.totalNetSurplus, compact)}
                  deltaText={`Avg ${formatSignedLKR(fireSummary.avgMonthlySurplus, compact)}/mo`}
                  deltaPositive={fireSummary.totalNetSurplus >= 0}
                  subtitle={
                    fireSummary.worstSurplusMonth
                      ? `Heaviest month: ${fireSummary.worstSurplusMonth.label} (${formatSignedLKR(fireSummary.worstSurplusMonth.surplus, compact)})`
                      : "Passive minus total obligations"
                  }
                  tone={fireSummary.totalNetSurplus >= 0 ? "mint" : "coral"}
                  icon={<Scale className="w-5 h-5" />}
                />
              </section>

              {/* Row 2: Passive vs Stacked Obligations (8 cols) + Obligation Mix Donut (4 cols) */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-8 beta-card p-5">
                  <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                    <div>
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Passive Income vs Monthly Obligations
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        Monthly passive income compared side-by-side against Fixed Expense, Vehicle Loan &amp; OD (Settlements + Interest)
                      </p>
                    </div>
                  </div>

                  <div className="h-[290px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={fireSummary.months}
                        margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
                        barGap={4}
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
                          tickFormatter={formatAxisLKR}
                          tick={{ fontSize: 11, fill: "#8A94A6" }}
                          axisLine={false}
                          tickLine={false}
                          width={52}
                        />
                        <Tooltip
                          content={({ active, payload }) => {
                            if (!active || !payload?.length) return null;
                            const p = payload[0].payload as (typeof fireSummary.months)[number];
                            return (
                              <div className="beta-tooltip px-3.5 py-2.5 text-[12px] space-y-1.5 min-w-[235px]">
                                <div className="flex items-center justify-between gap-3 border-b border-[#F0F2F7] pb-1">
                                  <span className="font-bold text-[#1A1D29]">
                                    {p.label}
                                  </span>
                                  <span
                                    className={`text-[11px] font-bold tabular-nums px-1.5 py-0.5 rounded ${
                                      p.fireCoveragePct >= 100
                                        ? "bg-[#E6FCF5] text-[#0CA678]"
                                        : "bg-[#FFF5F5] text-[#E03131]"
                                    }`}
                                  >
                                    {p.fireCoveragePct.toFixed(1)}% FIRE
                                  </span>
                                </div>

                                <div className="flex justify-between gap-4">
                                  <span className="text-[#5A6478]">Passive Income</span>
                                  <span className="font-bold text-[#0CA678] tabular-nums">
                                    {formatLKR(p.passiveIncome, false)}
                                  </span>
                                </div>

                                <div className="pt-1 border-t border-[#F0F2F7] space-y-0.5 text-[11.5px]">
                                  <div className="flex justify-between gap-4">
                                    <span className="text-[#5A6478]">Fixed Expense</span>
                                    <span className="tabular-nums text-[#1A1D29]">
                                      {formatLKR(p.fixedExpense, false)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between gap-4">
                                    <span className="text-[#5A6478]">Vehicle Loan</span>
                                    <span className="tabular-nums font-medium text-[#D97706]">
                                      {p.vehicleLoan > 0
                                        ? formatLKR(p.vehicleLoan, false)
                                        : "—"}
                                    </span>
                                  </div>
                                  {p.vehicleLoanItems.length > 0 && (
                                    <div className="pl-2 space-y-0.5 text-[10.5px] text-[#8A94A6]">
                                      {p.vehicleLoanItems.map((item, i) => (
                                        <div key={i} className="flex justify-between gap-2">
                                          <span className="truncate">
                                            {item.loanName}
                                            {item.kind === "settlement" ? " (Settled)" : ""}
                                          </span>
                                          <span className="tabular-nums shrink-0">
                                            {formatLKR(item.amount, true)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <div className="flex justify-between gap-4">
                                    <span className="text-[#5A6478]">OD Settlements</span>
                                    <span className="tabular-nums font-medium text-[#7950F2]">
                                      {p.odSettlements > 0
                                        ? formatLKR(p.odSettlements, false)
                                        : "—"}
                                    </span>
                                  </div>
                                  {p.odSettlementItems.length > 0 && (
                                    <div className="pl-2 space-y-0.5 text-[10.5px] text-[#8A94A6]">
                                      {p.odSettlementItems.map((item, i) => (
                                        <div key={i} className="flex justify-between gap-2">
                                          <span className="truncate">
                                            {item.loanName} ({item.date})
                                          </span>
                                          <span className="tabular-nums shrink-0">
                                            {formatLKR(item.amount, true)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <div className="flex justify-between gap-4">
                                    <span className="text-[#5A6478]">OD Interest</span>
                                    <span className="tabular-nums font-medium text-[#E64980]">
                                      {p.odInterest > 0
                                        ? formatLKR(p.odInterest, false)
                                        : "—"}
                                    </span>
                                  </div>
                                  {p.odInterestItems.length > 0 && (
                                    <div className="pl-2 space-y-0.5 text-[10.5px] text-[#8A94A6]">
                                      {p.odInterestItems.map((item, i) => (
                                        <div key={i} className="flex justify-between gap-2">
                                          <span className="truncate">
                                            {item.loanName} ({item.date})
                                          </span>
                                          <span className="tabular-nums shrink-0">
                                            {formatLKR(item.amount, true)}
                                          </span>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="pt-1 border-t border-[#F0F2F7] space-y-0.5">
                                  <div className="flex justify-between gap-4 font-semibold">
                                    <span className="text-[#1A1D29]">Total Obligations</span>
                                    <span className="tabular-nums text-[#1A1D29]">
                                      {formatLKR(p.totalObligations, false)}
                                    </span>
                                  </div>
                                  <div className="flex justify-between gap-4 font-bold">
                                    <span className="text-[#5A6478]">
                                      {p.netSurplus >= 0 ? "Surplus" : "Shortfall"}
                                    </span>
                                    <span
                                      className={`tabular-nums ${
                                        p.netSurplus >= 0
                                          ? "text-[#0CA678]"
                                          : "text-[#E03131]"
                                      }`}
                                    >
                                      {formatSignedLKR(p.netSurplus, false)}
                                    </span>
                                  </div>
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="passiveIncome"
                          stackId="passive"
                          name="Passive Income"
                          fill="#20C997"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={20}
                        />
                        <Bar
                          dataKey="fixedExpense"
                          stackId="obligation"
                          name="Fixed Expense"
                          fill="#64748B"
                          maxBarSize={20}
                        />
                        <Bar
                          dataKey="vehicleLoan"
                          stackId="obligation"
                          name="Vehicle Loan"
                          fill="#F59F00"
                          maxBarSize={20}
                        />
                        <Bar
                          dataKey="odSettlements"
                          stackId="obligation"
                          name="OD Settlements"
                          fill="#7950F2"
                          maxBarSize={20}
                        />
                        <Bar
                          dataKey="odInterest"
                          stackId="obligation"
                          name="OD Interest"
                          fill="#E64980"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={20}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                      Passive Income
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#64748B]" />
                      Fixed Expense ({formatLKR(fireSummary.fixedMonthlyExpense, true)}/mo)
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#F59F00]" />
                      Vehicle Loan
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#7950F2]" />
                      OD Settlements
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#E64980]" />
                      OD Interest
                    </span>
                  </div>
                </div>

                {/* Obligation Mix Donut */}
                <div className="lg:col-span-4 beta-card p-5 flex flex-col justify-between">
                  <div>
                    <h2 className="text-[14px] font-bold text-[#1A1D29]">
                      Obligation Breakdown
                    </h2>
                    <p className="text-[11.5px] text-[#8A94A6]">
                      Period total across {fireSummary.totalMonths} months
                    </p>

                    <div className="h-[175px] relative mt-2">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={fireSummary.obligationSlices}
                            dataKey="value"
                            nameKey="name"
                            cx="50%"
                            cy="50%"
                            innerRadius={52}
                            outerRadius={75}
                            paddingAngle={2}
                            strokeWidth={0}
                          >
                            {fireSummary.obligationSlices.map((s) => (
                              <Cell key={s.key} fill={s.color} />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(val) => formatLKR(Number(val), false)}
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
                        <span className="text-[10px] font-medium text-[#8A94A6]">
                          Obligations
                        </span>
                        <span className="text-[15px] font-bold text-[#1A1D29] tabular-nums">
                          {formatLKR(fireSummary.totalObligations, true)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2 pt-2.5 border-t border-[#F0F2F7] space-y-2">
                    {fireSummary.obligationSlices.map((s) => (
                      <div
                        key={s.key}
                        className="flex items-center justify-between gap-2 text-[11.5px]"
                      >
                        <span className="inline-flex items-center gap-1.5 text-[#5A6478] truncate">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: s.color }}
                          />
                          <span className="truncate">{s.name}</span>
                        </span>
                        <span className="font-semibold text-[#1A1D29] tabular-nums shrink-0">
                          {formatLKR(s.value, compact)}{" "}
                          <span className="text-[#8A94A6] font-normal">
                            ({s.pct.toFixed(1)}%)
                          </span>
                        </span>
                      </div>
                    ))}

                    <div className="pt-2 border-t border-[#F0F2F7] flex items-center justify-between text-[11.5px]">
                      <span className="font-semibold text-[#5A6478]">
                        Passive Earned
                      </span>
                      <span className="font-bold text-[#0CA678] tabular-nums">
                        {formatLKR(fireSummary.totalPassive, compact)}
                      </span>
                    </div>
                  </div>
                </div>
              </section>

              {/* Row 3: Monthly Surplus/Shortfall (7 cols) + FIRE Coverage % Trend (5 cols) */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 beta-card p-5">
                  <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
                    <div>
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Monthly FIRE Surplus / Shortfall
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        Passive Income minus (Fixed Expense + Vehicle Loan + OD Settlements &amp; Interest)
                      </p>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${
                        fireSummary.avgMonthlySurplus >= 0
                          ? "bg-[#E6FCF5] text-[#0CA678]"
                          : "bg-[#FFF5F5] text-[#E03131]"
                      }`}
                    >
                      Avg {formatSignedLKR(fireSummary.avgMonthlySurplus, true)}/mo
                    </span>
                  </div>

                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={fireSummary.months}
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
                          tickFormatter={formatAxisLKR}
                          tick={{ fontSize: 11, fill: "#8A94A6" }}
                          axisLine={false}
                          tickLine={false}
                          width={52}
                        />
                        <ReferenceLine y={0} stroke="#CBD5E1" strokeWidth={1.2} />
                        <Tooltip
                          formatter={(val) => [
                            formatSignedLKR(Number(val), false),
                            "Net Surplus / Gap",
                          ]}
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #ECEEF5",
                            boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                            fontSize: "12px",
                          }}
                        />
                        <Bar
                          dataKey="netSurplus"
                          name="Net Surplus / Gap"
                          radius={[4, 4, 4, 4]}
                          maxBarSize={26}
                        >
                          {fireSummary.months.map((m) => (
                            <Cell
                              key={m.yearMonth}
                              fill={m.netSurplus >= 0 ? "#20C997" : "#FA5252"}
                            />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 text-[11.5px] text-[#5A6478]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#20C997]" />
                      FIRE Surplus
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#FA5252]" />
                      Shortfall (Covered by Salary / Savings)
                    </span>
                  </div>
                </div>

                {/* FIRE Coverage % Trend */}
                <div className="lg:col-span-5 beta-card p-5">
                  <div className="flex items-start justify-between gap-2 mb-4 flex-wrap">
                    <div>
                      <h2 className="text-[14px] font-bold text-[#1A1D29]">
                        Monthly FIRE Coverage %
                      </h2>
                      <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
                        Passive income as % of total obligations (100% = full FIRE)
                      </p>
                    </div>
                  </div>

                  <div className="h-[250px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart
                        data={fireSummary.months}
                        margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
                      >
                        <defs>
                          <linearGradient id="fireCovGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3B5BDB" stopOpacity={0.22} />
                            <stop offset="95%" stopColor="#3B5BDB" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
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
                          tickFormatter={(v) => `${Math.round(Number(v))}%`}
                          tick={{ fontSize: 11, fill: "#8A94A6" }}
                          axisLine={false}
                          tickLine={false}
                          width={42}
                          domain={[
                            0,
                            (dataMax: number) => Math.max(110, Math.ceil(dataMax * 1.1)),
                          ]}
                        />
                        <ReferenceLine
                          y={100}
                          stroke="#0CA678"
                          strokeWidth={1.5}
                          strokeDasharray="6 4"
                          label={{
                            value: "100% FIRE",
                            position: "insideTopRight",
                            fill: "#0CA678",
                            fontSize: 10.5,
                            fontWeight: 600,
                          }}
                        />
                        <Tooltip
                          formatter={(val, name) => [
                            `${Number(val).toFixed(1)}%`,
                            String(name),
                          ]}
                          contentStyle={{
                            borderRadius: "10px",
                            border: "1px solid #ECEEF5",
                            boxShadow: "0 12px 30px rgba(24,39,75,0.12)",
                            fontSize: "12px",
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="fireCoveragePct"
                          name="Total FIRE Coverage"
                          stroke="#3B5BDB"
                          strokeWidth={2.2}
                          fill="url(#fireCovGrad)"
                          dot={{ r: 3, fill: "#3B5BDB", strokeWidth: 0 }}
                          activeDot={{ r: 5 }}
                        />
                        <Line
                          type="monotone"
                          dataKey="fixedCoveragePct"
                          name={`vs Fixed ${formatLKR(fireSummary.fixedMonthlyExpense, true)}`}
                          stroke="#20C997"
                          strokeWidth={1.6}
                          strokeDasharray="4 3"
                          dot={false}
                        />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="mt-3 pt-3 border-t border-[#F0F2F7] flex items-center gap-4 flex-wrap text-[11.5px] text-[#5A6478]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-3 h-0.5 bg-[#3B5BDB]" />
                      Total Obligations Coverage
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-4 h-0.5 border-t-2 border-dashed border-[#20C997]" />
                      Fixed Living Coverage
                    </span>
                  </div>
                </div>
              </section>

              {/* Row 4: Monthly FIRE Ledger Table */}
              <section className="beta-card overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#F0F2F7] flex items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[14px] font-bold text-[#1A1D29]">
                      Monthly FIRE Ledger
                    </h2>
                    <p className="text-[11.5px] text-[#8A94A6]">
                      Passive income against fixed monthly expense, vehicle loan payments &amp; OD settlements + interest
                    </p>
                  </div>
                  <span className="text-[11.5px] text-[#8A94A6] tabular-nums">
                    {sortedFire.length} months
                  </span>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-[12px] border-collapse">
                    <thead>
                      <tr className="bg-[#F9FAFD] border-b border-[#ECEEF5] text-[10.5px] font-semibold uppercase tracking-wider text-[#8A94A6]">
                        {(
                          [
                            { key: "yearMonth", label: "Month", align: "left" },
                            { key: "passiveIncome", label: "Passive Income", align: "right" },
                            { key: "fixedExpense", label: "Fixed Expense", align: "right" },
                            { key: "vehicleLoan", label: "Vehicle Loan", align: "right" },
                            { key: "odSettlements", label: "OD Settlements", align: "right" },
                            { key: "odInterest", label: "OD Interest", align: "right" },
                            { key: "totalObligations", label: "Total Obligations", align: "right" },
                            { key: "netSurplus", label: "Surplus / Gap", align: "right" },
                            { key: "fireCoveragePct", label: "FIRE %", align: "right" },
                          ] as const
                        ).map((col) => (
                          <th
                            key={col.key}
                            onClick={() => toggleFireSort(col.key)}
                            className={`px-3 py-2.5 cursor-pointer select-none hover:text-[#1A1D29] ${
                              col.align === "left" ? "text-left" : "text-right"
                            } ${fireSortKey === col.key ? "text-[#3B5BDB]" : ""}`}
                          >
                            <span
                              className={`inline-flex items-center gap-1 ${
                                col.align === "right" ? "justify-end" : ""
                              }`}
                            >
                              {col.label}
                              <SortIcon
                                active={fireSortKey === col.key}
                                dir={fireSortDir}
                              />
                            </span>
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F0F2F7]">
                      {sortedFire.map((m) => (
                        <tr
                          key={m.yearMonth}
                          className="hover:bg-[#F9FAFD] transition-colors"
                        >
                          <td className="px-3 py-2 font-semibold text-[#1A1D29] whitespace-nowrap">
                            {m.label}
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-[#0CA678] tabular-nums whitespace-nowrap">
                            {formatLKR(m.passiveIncome, compact)}
                          </td>
                          <td className="px-3 py-2 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                            {formatLKR(m.fixedExpense, compact)}
                          </td>
                          <td className="px-3 py-2 text-right text-[#D97706] font-medium tabular-nums whitespace-nowrap">
                            {m.vehicleLoan > 0
                              ? formatLKR(m.vehicleLoan, compact)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right text-[#7950F2] font-medium tabular-nums whitespace-nowrap">
                            {m.odSettlements > 0
                              ? formatLKR(m.odSettlements, compact)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right text-[#E64980] font-medium tabular-nums whitespace-nowrap">
                            {m.odInterest > 0
                              ? formatLKR(m.odInterest, compact)
                              : "—"}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-[#1A1D29] tabular-nums whitespace-nowrap">
                            {formatLKR(m.totalObligations, compact)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right font-bold tabular-nums whitespace-nowrap ${
                              m.netSurplus >= 0
                                ? "text-[#0CA678]"
                                : "text-[#E03131]"
                            }`}
                          >
                            {formatSignedLKR(m.netSurplus, compact)}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <span
                              className={`inline-flex items-center justify-end rounded-full px-2 py-0.5 text-[11px] font-bold tabular-nums ${
                                m.fireCoveragePct >= 100
                                  ? "bg-[#E6FCF5] text-[#0CA678]"
                                  : m.fireCoveragePct >= 75
                                  ? "bg-[#FFF8E6] text-[#D97706]"
                                  : "bg-[#FFF5F5] text-[#E03131]"
                              }`}
                            >
                              {m.fireCoveragePct.toFixed(1)}%
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#F6F7FB] border-t border-[#ECEEF5] font-bold text-[#1A1D29]">
                        <td className="px-3 py-2.5">
                          Total ({sortedFire.length})
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#0CA678] tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalPassive, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalFixed, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#D97706] tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalVehicleLoan, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#7950F2] tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalOdSettlements, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right text-[#E64980] tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalOdInterest, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                          {formatLKR(fireSummary.totalObligations, compact)}
                        </td>
                        <td
                          className={`px-3 py-2.5 text-right tabular-nums whitespace-nowrap ${
                            fireSummary.totalNetSurplus >= 0
                              ? "text-[#0CA678]"
                              : "text-[#E03131]"
                          }`}
                        >
                          {formatSignedLKR(fireSummary.totalNetSurplus, compact)}
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                          {fireSummary.overallCoveragePct.toFixed(1)}%
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
