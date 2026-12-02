"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  Coins,
  ExternalLink,
  Landmark,
  LayoutDashboard,
  Lock,
  RefreshCw,
  TrendingUp,
  Wallet,
} from "lucide-react";
import type { DataSourceMode, StocksDBState } from "@/lib/types";
import type { MonthlySheetFlow, SheetTransaction } from "@/lib/sheets";
import { buildPortfolioOverview, getAvailableFYs, yearMonthToFY } from "@/lib/analytics";
import { getSheetAvailableFYs } from "@/lib/transaction-analytics";
import { formatLKR, formatPct, formatSignedLKR } from "@/lib/format";
import { KpiCard } from "./KpiCard";
import { MonthlyPerformanceChart } from "./MonthlyPerformanceChart";
import { CashReturnCard } from "./CashReturnCard";
import { MonthlyBreakdownTable } from "./MonthlyBreakdownTable";
import { HighlightsPanel } from "./HighlightsPanel";
import { TransactionsDashboard } from "./TransactionsDashboard";

type ActiveTab = "overview" | "transactions";

interface PortfolioCockpitProps {
  rawData: StocksDBState;
  sheetFlows?: Record<string, MonthlySheetFlow>;
  sheetTransactions?: SheetTransaction[];
  sheetMonths?: string[];
  sheetConnected?: boolean;
  source: DataSourceMode;
  fetchedAt: string;
  warning?: string;
}

export function PortfolioCockpit({
  rawData,
  sheetFlows = {},
  sheetTransactions = [],
  sheetMonths = [],
  sheetConnected = false,
  source,
  warning,
}: PortfolioCockpitProps) {
  const router = useRouter();
  const availableFYs = useMemo(() => {
    const merged = new Set<string>([
      ...getAvailableFYs(rawData),
      ...getSheetAvailableFYs(sheetTransactions, sheetMonths),
    ]);
    return Array.from(merged).sort((a, b) => b.localeCompare(a));
  }, [rawData, sheetTransactions, sheetMonths]);

  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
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

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-[#1A1D29]">
      {/* Slim BetaCRM Top Header */}
      <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-[#ECEEF5]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-[60px] flex items-center justify-between gap-3">
          {/* Left: Brand & View Switcher */}
          <div className="flex items-center gap-3 sm:gap-5 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-[9px] bg-[#3B5BDB] text-white flex items-center justify-center font-bold text-[14px] shadow-[0_2px_8px_rgba(59,91,219,0.28)] shrink-0">
                C
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="text-[16px] font-bold tracking-tight text-[#1A1D29] truncate">
                    CSE Portfolio
                  </h1>
                  <span
                    className={`hidden md:inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10.5px] font-semibold ${
                      source === "live"
                        ? "bg-[#E6FCF5] text-[#0CA678]"
                        : "bg-[#FFF8E6] text-[#D97706]"
                    }`}
                  >
                    <Lock className="w-2.5 h-2.5" />
                    {source === "live" ? "Live · Read-Only" : "Preview · Read-Only"}
                  </span>
                </div>
              </div>
            </div>

            {/* Primary View Tabs: Overview | Transactions */}
            <nav
              aria-label="Dashboard views"
              className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5] shrink-0"
            >
              <button
                type="button"
                onClick={() => setActiveTab("overview")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-semibold transition-all ${
                  activeTab === "overview"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Overview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("transactions")}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[7px] text-[12px] font-semibold transition-all ${
                  activeTab === "transactions"
                    ? "bg-white text-[#3B5BDB] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                    : "text-[#8A94A6] hover:text-[#1A1D29]"
                }`}
              >
                <ArrowLeftRight className="w-3.5 h-3.5" />
                Transactions
                {scopedTxCount > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold tabular-nums ${
                      activeTab === "transactions"
                        ? "bg-[#EEF2FF] text-[#3B5BDB]"
                        : "bg-[#ECEEF5] text-[#5A6478]"
                    }`}
                  >
                    {scopedTxCount}
                  </span>
                )}
              </button>
            </nav>
          </div>

          {/* Right: Scope Controls + Compact Toggle + Refresh */}
          <div className="flex items-center gap-2 flex-wrap justify-end">
            {/* FY Selector */}
            <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5]">
              {availableFYs.slice(0, 3).map((fy) => (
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
              title="Refresh data from Upstash Redis"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`}
              />
            </button>

            {/* Quick link to Vault for edits */}
            <a
              href="https://financial-dashboard-tau-opal.vercel.app/stocks"
              target="_blank"
              rel="noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 h-8 px-3 rounded-[8px] bg-[#EEF2FF] text-[#3B5BDB] text-[11.5px] font-semibold hover:bg-[#E0E7FF] transition-colors"
              title="Open Vault to add or edit records"
            >
              Manage in Vault
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </header>

      {/* Main Single-Viewport Cockpit Content */}
      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-4 space-y-4">
        {warning && (
          <div className="rounded-[10px] border border-[#FDE68A] bg-[#FFFBEB] px-4 py-2.5 text-[12px] text-[#92400E] flex items-center justify-between gap-2">
            <span>{warning}</span>
            <span className="font-mono text-[11px] text-[#B45309] shrink-0">
              KV_REST_API_URL + KV_REST_API_READ_ONLY_TOKEN
            </span>
          </div>
        )}

        {activeTab === "transactions" ? (
          <TransactionsDashboard
            transactions={sheetTransactions}
            months={sheetMonths}
            selectedFY={selectedFY}
            compact={compact}
            connected={sheetConnected}
          />
        ) : (
          <>
            {/* Row 1: 4 BetaCRM Hero KPI Cards */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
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
      </main>
    </div>
  );
}
