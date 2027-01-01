"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  CandlestickChart,
  Coins,
  ExternalLink,
  Landmark,
  LayoutDashboard,
  Lock,
  Percent,
  RefreshCw,
  Sun,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { DataSourceMode, LoansDBState, StocksDBState } from "@/lib/types";
import type { MonthlySheetFlow, SheetTransaction } from "@/lib/sheets";
import type { SolarBillingCycle, SolarCalendarMonth } from "@/lib/solar-sheets";
import type {
  FinancialMonthCapital,
  FinancialMonthIncome,
} from "@/lib/financials-sheets";
import { buildPortfolioOverview, getAvailableFYs, yearMonthToFY } from "@/lib/analytics";
import { getSheetAvailableFYs } from "@/lib/transaction-analytics";
import { getSolarAvailableFYs } from "@/lib/solar-analytics";
import { formatLKR, formatPct, formatSignedLKR } from "@/lib/format";
import { KpiCard } from "./KpiCard";
import { MonthlyPerformanceChart } from "./MonthlyPerformanceChart";
import { CashReturnCard } from "./CashReturnCard";
import { MonthlyBreakdownTable } from "./MonthlyBreakdownTable";
import { HighlightsPanel } from "./HighlightsPanel";
import { TransactionsDashboard } from "./TransactionsDashboard";
import { StockPerformanceDashboard } from "./StockPerformanceDashboard";
import { SolarDashboard } from "./SolarDashboard";
import { FinancialsDashboard } from "./FinancialsDashboard";

export type ParentSectionId = "cse" | "financials" | "solar";
type CseSubTab = "overview" | "stocks" | "transactions";

interface ParentSectionConfig {
  id: ParentSectionId;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

/**
 * Top-level Financial Dashboard sections.
 * Add future parent sections (e.g. Fixed Deposits, Net Worth, Real Estate) here.
 */
const PARENT_SECTIONS: ParentSectionConfig[] = [
  {
    id: "cse",
    label: "CSE Portfolio",
    shortLabel: "CSE",
    icon: CandlestickChart,
  },
  {
    id: "financials",
    label: "Financials",
    shortLabel: "Financials",
    icon: Landmark,
  },
  {
    id: "solar",
    label: "Solar Performance",
    shortLabel: "Solar",
    icon: Sun,
  },
];

interface PortfolioCockpitProps {
  rawData: StocksDBState;
  loansData?: LoansDBState;
  loansConnected?: boolean;
  sheetFlows?: Record<string, MonthlySheetFlow>;
  sheetTransactions?: SheetTransaction[];
  sheetMonths?: string[];
  sheetConnected?: boolean;
  solarCycles?: SolarBillingCycle[];
  solarCalendarMonths?: SolarCalendarMonth[];
  solarConnected?: boolean;
  financialsIncome?: FinancialMonthIncome[];
  financialsCapital?: FinancialMonthCapital[];
  financialsFys?: string[];
  financialsConnected?: boolean;
  source: DataSourceMode;
  fetchedAt: string;
  warning?: string;
}

export function PortfolioCockpit({
  rawData,
  loansData,
  loansConnected = false,
  sheetFlows = {},
  sheetTransactions = [],
  sheetMonths = [],
  sheetConnected = false,
  solarCycles = [],
  solarCalendarMonths = [],
  solarConnected = false,
  financialsIncome = [],
  financialsCapital = [],
  financialsFys = [],
  financialsConnected = false,
  source,
  warning,
}: PortfolioCockpitProps) {
  const router = useRouter();
  const availableFYs = useMemo(() => {
    const merged = new Set<string>([
      ...getAvailableFYs(rawData),
      ...getSheetAvailableFYs(sheetTransactions, sheetMonths),
      ...getSolarAvailableFYs(solarCycles),
      ...financialsFys,
    ]);
    return Array.from(merged).sort((a, b) => b.localeCompare(a));
  }, [rawData, sheetTransactions, sheetMonths, solarCycles, financialsFys]);

  const [activeSection, setActiveSection] = useState<ParentSectionId>("cse");
  const [cseSubTab, setCseSubTab] = useState<CseSubTab>("overview");
  const [selectedFY, setSelectedFY] = useState<string>(
    availableFYs[0] || "ALL"
  );
  const [compact, setCompact] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const overview = useMemo(
    () => buildPortfolioOverview(rawData, selectedFY, sheetFlows),
    [rawData, selectedFY, sheetFlows]
  );

  const scopedTxCount = useMemo(
    () =>
      sheetTransactions.filter(
        (tx) => selectedFY === "ALL" || yearMonthToFY(tx.yearMonth) === selectedFY
      ).length,
    [sheetTransactions, selectedFY]
  );

  const handleRefresh = () => {
    setRefreshing(true);
    router.refresh();
    setTimeout(() => setRefreshing(false), 600);
  };

  const { kpis } = overview;

  const isCurrentSectionLive =
    activeSection === "solar"
      ? solarConnected
      : activeSection === "financials"
      ? financialsConnected
      : source === "live";

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-[#1A1D29]">
      {/* Slim Top Header with Parent-Level Section Switcher */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#ECEEF5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 min-h-[60px] py-2 flex items-center justify-between gap-3 flex-wrap">
          {/* Left: Brand & Parent Section Switcher */}
          <div className="flex items-center gap-3 sm:gap-5 min-w-0 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-[9px] bg-[#3B5BDB] text-white flex items-center justify-center font-bold text-[14px] shadow-[0_2px_8px_rgba(59,91,219,0.28)] shrink-0">
                F
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[15.5px] font-bold tracking-tight text-[#1A1D29] truncate">
                    Financial Dashboard
                  </h1>
                  <span
                    className={`hidden xl:inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                      isCurrentSectionLive
                        ? "bg-[#E6FCF5] text-[#0CA678]"
                        : "bg-[#FFF8E6] text-[#D97706]"
                    }`}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    {isCurrentSectionLive ? "Live · Read-Only" : "Preview · Read-Only"}
                  </span>
                </div>
              </div>
            </div>

            {/* Parent-Level Sections Navigation */}
            <nav
              aria-label="Financial dashboard sections"
              className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[10px] border border-[#ECEEF5] overflow-x-auto max-w-full"
            >
              {PARENT_SECTIONS.map((section) => {
                const Icon = section.icon;
                const active = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setActiveSection(section.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[7px] text-[12px] font-semibold transition-all whitespace-nowrap ${
                      active
                        ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 ${
                        active && section.id === "solar"
                          ? "text-[#D97706]"
                          : active && section.id === "financials"
                          ? "text-[#6741D9]"
                          : ""
                      }`}
                    />
                    <span className="hidden sm:inline">{section.label}</span>
                    <span className="sm:hidden">{section.shortLabel}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right: Global Period Scope + Compact Toggle + Refresh */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* FY Selector */}
            <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5]">
              {availableFYs.slice(0, 4).map((fy) => (
                <button
                  key={fy}
                  type="button"
                  onClick={() => setSelectedFY(fy)}
                  className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
                    selectedFY === fy
                      ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                      : "text-[#8A94A6] hover:text-[#1A1D29]"
                  }`}
                >
                  FY {fy.slice(2, 4)}/{fy.slice(7, 9)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedFY("ALL")}
                className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
                  selectedFY === "ALL"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                All-Time
              </button>
            </div>

            {/* Compact vs Exact LKR Toggle */}
            <button
              type="button"
              onClick={() => setCompact((c) => !c)}
              className="h-8 px-2.5 rounded-[8px] border border-[#ECEEF5] bg-white text-[11.5px] font-medium text-[#5A6478] hover:text-[#1A1D29] hover:bg-[#F9FAFD] transition-colors tabular-nums"
              title="Toggle compact (M/K) vs exact LKR numbers"
            >
              {compact ? "Rs. M/K" : "Exact Rs."}
            </button>

            {/* Refresh */}
            <button
              type="button"
              onClick={handleRefresh}
              className="h-8 w-8 rounded-[8px] border border-[#ECEEF5] bg-white flex items-center justify-center text-[#5A6478] hover:text-[#3B5BDB] hover:bg-[#F9FAFD] transition-colors"
              title="Refresh live read-only data"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-4">
        {activeSection === "solar" ? (
          <SolarDashboard
            cycles={solarCycles}
            calendarMonths={solarCalendarMonths}
            selectedFY={selectedFY}
            compact={compact}
            connected={solarConnected}
          />
        ) : activeSection === "financials" ? (
          <FinancialsDashboard
            incomeMonths={financialsIncome}
            capitalMonths={financialsCapital}
            loansData={loansData}
            loansConnected={loansConnected}
            selectedFY={selectedFY}
            compact={compact}
            connected={financialsConnected}
          />
        ) : (
          <>
            {/* CSE Portfolio Sub-Navigation Bar */}
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2.5 flex-wrap">
                <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#EEF2FF] text-[#3B5BDB] px-2.5 py-1 text-[11.5px] font-semibold">
                  <CandlestickChart className="w-3.5 h-3.5" />
                  CSE Portfolio
                </span>

                <nav
                  aria-label="CSE Portfolio views"
                  className="inline-flex items-center bg-white p-0.5 rounded-[8px] border border-[#ECEEF5]"
                >
                  <button
                    type="button"
                    onClick={() => setCseSubTab("overview")}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11.5px] font-semibold transition-all ${
                      cseSubTab === "overview"
                        ? "bg-[#EEF2FF] text-[#3B5BDB]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    <LayoutDashboard className="w-3 h-3" />
                    Overview
                  </button>
                  <button
                    type="button"
                    onClick={() => setCseSubTab("stocks")}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11.5px] font-semibold transition-all ${
                      cseSubTab === "stocks"
                        ? "bg-[#EEF2FF] text-[#3B5BDB]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    <BarChart3 className="w-3 h-3" />
                    Stock Performance
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                        cseSubTab === "stocks"
                          ? "bg-white text-[#3B5BDB]"
                          : "bg-[#F6F7FB] text-[#5A6478]"
                      }`}
                    >
                      10
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCseSubTab("transactions")}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-[11.5px] font-semibold transition-all ${
                      cseSubTab === "transactions"
                        ? "bg-[#EEF2FF] text-[#3B5BDB]"
                        : "text-[#8A94A6] hover:text-[#1A1D29]"
                    }`}
                  >
                    <ArrowLeftRight className="w-3 h-3" />
                    Transactions
                    {scopedTxCount > 0 && (
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                          cseSubTab === "transactions"
                            ? "bg-white text-[#3B5BDB]"
                            : "bg-[#F6F7FB] text-[#5A6478]"
                        }`}
                      >
                        {scopedTxCount}
                      </span>
                    )}
                  </button>
                </nav>
              </div>

              <a
                href="https://financial-dashboard-tau-opal.vercel.app/stocks"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-[7px] bg-[#EEF2FF] text-[#3B5BDB] text-[11.5px] font-semibold hover:bg-[#E0E7FF] transition-colors"
                title="Open Vault to add or edit CSE records"
              >
                Manage in Vault
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {warning && (
              <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-[12px] text-[#92400E] flex items-center justify-between gap-2">
                <span>{warning}</span>
                <span className="font-mono text-[11px] text-[#B45309] shrink-0">
                  KV_REST_API_URL + KV_REST_API_READ_ONLY_TOKEN
                </span>
              </div>
            )}

            {cseSubTab === "transactions" ? (
              <TransactionsDashboard
                transactions={sheetTransactions}
                months={sheetMonths}
                selectedFY={selectedFY}
                compact={compact}
                connected={sheetConnected}
              />
            ) : cseSubTab === "stocks" ? (
              <StockPerformanceDashboard
                rawData={rawData}
                transactions={sheetTransactions}
                compact={compact}
                connected={sheetConnected}
              />
            ) : (
              <>
                {/* Row 1: 6 BetaCRM Hero KPI Cards */}
                <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <KpiCard
                    label={`Portfolio Value · ${overview.asOfLabel}`}
                    value={formatLKR(kpis.portfolioValue, compact)}
                    deltaText={formatPct(kpis.unrealizedGainPct)}
                    deltaPositive={kpis.unrealizedGain >= 0}
                    subtitle={
                      kpis.cashAvailable > 0
                        ? `Cost ${formatLKR(kpis.investedCost, compact)} · Cash ${formatLKR(kpis.cashAvailable, compact)} · Unr ${formatSignedLKR(kpis.unrealizedGain, compact)}`
                        : `Invested ${formatLKR(kpis.investedCost, compact)} · Unr ${formatSignedLKR(kpis.unrealizedGain, compact)}`
                    }
                    tone="cobalt"
                    icon={<Wallet className="w-5 h-5" />}
                  />

                  <KpiCard
                    label="Organic Portfolio Growth"
                    value={formatSignedLKR(kpis.totalOrganicGrowth, compact)}
                    deltaText={formatPct(kpis.totalOrganicGrowthPct)}
                    deltaPositive={kpis.totalOrganicGrowth >= 0}
                    subtitle={`Avg ${formatSignedLKR(kpis.avgMonthlyGrowth, compact)}/mo · ${kpis.positiveMonths}/${kpis.totalGrowthMonths} mos positive`}
                    tone={kpis.totalOrganicGrowth >= 0 ? "mint" : "coral"}
                    icon={<TrendingUp className="w-5 h-5" />}
                  />

                  <KpiCard
                    label="Realized Gains"
                    value={formatSignedLKR(kpis.totalRealizedGain, compact)}
                    deltaText={formatPct(kpis.avgRealizedReturnPct)}
                    deltaPositive={kpis.totalRealizedGain >= 0}
                    subtitle={
                      kpis.closedTradesCount > 0
                        ? `${kpis.closedTradesCount} closed trades · Ann ${formatPct(kpis.avgRealizedAnnualPct)}`
                        : "Monthly realized gains & payouts"
                    }
                    tone="amber"
                    icon={<Landmark className="w-5 h-5" />}
                  />

                  <KpiCard
                    label="Total Dividends"
                    value={formatLKR(kpis.totalDividends, compact)}
                    deltaText={
                      kpis.grossDividendYieldPct > 0
                        ? `${formatPct(kpis.grossDividendYieldPct, false)} yield`
                        : undefined
                    }
                    deltaPositive={true}
                    subtitle={`${kpis.dividendPayoutCount} ${kpis.dividendPayoutCount === 1 ? "payout" : "payouts"} across ${overview.dividendStocks.length} stocks`}
                    tone="violet"
                    icon={<Coins className="w-5 h-5" />}
                  />

                  <KpiCard
                    label="XIRR (Money-Weighted)"
                    value={
                      kpis.xirrPct !== null ? formatPct(kpis.xirrPct) : "—"
                    }
                    deltaText={kpis.xirrPct !== null ? "p.a." : undefined}
                    deltaPositive={(kpis.xirrPct ?? 0) >= 0}
                    showDeltaArrow={false}
                    subtitle={
                      kpis.xirrPct !== null
                        ? `External deposits · net div (15% WHT) · ${kpis.returnPeriodMonths} ${kpis.returnPeriodMonths === 1 ? "mo" : "mos"}`
                        : "Insufficient valued period for XIRR"
                    }
                    tone={(kpis.xirrPct ?? 0) >= 0 ? "mint" : "coral"}
                    icon={<Percent className="w-5 h-5" />}
                  />

                  <KpiCard
                    label="TWRR (Time-Weighted)"
                    value={
                      kpis.returnPeriodMonths >= 12
                        ? kpis.twrrAnnualizedPct !== null
                          ? formatPct(kpis.twrrAnnualizedPct)
                          : "—"
                        : kpis.twrrCumulativePct !== null
                          ? formatPct(kpis.twrrCumulativePct)
                          : "—"
                    }
                    deltaText={
                      kpis.returnPeriodMonths >= 12
                        ? kpis.twrrCumulativePct !== null
                          ? `Cum ${formatPct(kpis.twrrCumulativePct)}`
                          : undefined
                        : kpis.twrrAnnualizedPct !== null
                          ? `Ann ${formatPct(kpis.twrrAnnualizedPct)}`
                          : undefined
                    }
                    deltaPositive={
                      kpis.returnPeriodMonths >= 12
                        ? (kpis.twrrCumulativePct ?? 0) >= 0
                        : (kpis.twrrAnnualizedPct ?? 0) >= 0
                    }
                    subtitle={
                      kpis.twrrCumulativePct !== null
                        ? `${kpis.returnPeriodMonths >= 12 ? "Annualized p.a." : "Cumulative"} · ${kpis.returnPeriodMonths} ${kpis.returnPeriodMonths === 1 ? "mo" : "mos"} · external flows`
                        : "Insufficient valued period for TWRR"
                    }
                    tone={(kpis.twrrCumulativePct ?? 0) >= 0 ? "cyan" : "coral"}
                    icon={<Activity className="w-5 h-5" />}
                  />
                </section>

                {/* Row 2: 65% Monthly Performance Chart + 35% Cash Return Ring */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-8">
                    <MonthlyPerformanceChart
                      rows={overview.monthlyRows}
                      compact={compact}
                      bestMonth={kpis.bestGrowthMonth}
                      avgMonthlyGrowth={kpis.avgMonthlyGrowth}
                      positiveMonths={kpis.positiveMonths}
                      totalGrowthMonths={kpis.totalGrowthMonths}
                      totalOrganicGrowth={kpis.totalOrganicGrowth}
                    />
                  </div>
                  <div className="lg:col-span-4">
                    <CashReturnCard
                      totalRealizedGain={kpis.totalRealizedGain}
                      totalDividends={kpis.totalDividends}
                      netCashReturn={kpis.netCashReturn}
                      topDividendStocks={overview.dividendStocks}
                      compact={compact}
                    />
                  </div>
                </section>

                {/* Row 3: 55% Monthly Breakdown Table + 45% Dividends & Realized Highlights */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                  <div className="lg:col-span-7">
                    <MonthlyBreakdownTable
                      rows={overview.monthlyRows}
                      compact={compact}
                    />
                  </div>
                  <div className="lg:col-span-5">
                    <HighlightsPanel
                      dividendStocks={overview.dividendStocks}
                      realizedTrades={overview.realizedTrades}
                      compact={compact}
                    />
                  </div>
                </section>
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
