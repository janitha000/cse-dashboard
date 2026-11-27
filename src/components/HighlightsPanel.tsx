"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type {
  ComputedDividendStock,
  ComputedRealizedTrade,
} from "@/lib/analytics";
import {
  formatLKR,
  formatPct,
  formatShortDate,
  formatSignedLKR,
} from "@/lib/format";

type DivSortKey = "totalDividend" | "sharePct" | "grossYieldPct";
type RealizedSortKey = "sellDate" | "absoluteGain" | "returnPct" | "annualPct";
type SortDir = "asc" | "desc";

interface HighlightsPanelProps {
  dividendStocks: ComputedDividendStock[];
  realizedTrades: ComputedRealizedTrade[];
  compact: boolean;
}

export function HighlightsPanel({
  dividendStocks,
  realizedTrades,
  compact,
}: HighlightsPanelProps) {
  const [tab, setTab] = useState<"dividends" | "realized">("dividends");

  const [divSortKey, setDivSortKey] = useState<DivSortKey>("totalDividend");
  const [divSortDir, setDivSortDir] = useState<SortDir>("desc");

  const [realSortKey, setRealSortKey] = useState<RealizedSortKey>("sellDate");
  const [realSortDir, setRealSortDir] = useState<SortDir>("desc");

  const handleDivSort = (key: DivSortKey) => {
    if (divSortKey === key) {
      setDivSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setDivSortKey(key);
      setDivSortDir("desc");
    }
  };

  const handleRealSort = (key: RealizedSortKey) => {
    if (realSortKey === key) {
      setRealSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setRealSortKey(key);
      setRealSortDir("desc");
    }
  };

  const sortedDividends = useMemo(() => {
    const copy = [...dividendStocks];
    copy.sort((a, b) => {
      const valA = a[divSortKey];
      const valB = b[divSortKey];
      return divSortDir === "asc" ? valA - valB : valB - valA;
    });
    return copy;
  }, [dividendStocks, divSortKey, divSortDir]);

  const sortedRealized = useMemo(() => {
    const copy = [...realizedTrades];
    copy.sort((a, b) => {
      if (realSortKey === "sellDate") {
        const cmp = a.sellDate.localeCompare(b.sellDate);
        return realSortDir === "asc" ? cmp : -cmp;
      }
      const valA = a[realSortKey];
      const valB = b[realSortKey];
      return realSortDir === "asc" ? valA - valB : valB - valA;
    });
    return copy;
  }, [realizedTrades, realSortKey, realSortDir]);

  const renderIcon = (active: boolean, dir: SortDir) => {
    if (!active) return <ArrowUpDown className="w-3 h-3 text-[#C1C9DB]" />;
    return dir === "desc" ? (
      <ArrowDown className="w-3 h-3 text-[#3B5BDB]" />
    ) : (
      <ArrowUp className="w-3 h-3 text-[#3B5BDB]" />
    );
  };

  return (
    <div className="beta-card flex flex-col overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
            {tab === "dividends" ? "Dividend Yield by Stock" : "Closed Realized Trades"}
          </h2>
          <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
            {tab === "dividends"
              ? "Total dividend payouts & yield on cost"
              : "Prorated cost basis & annualized returns"}
          </p>
        </div>

        <div className="inline-flex items-center bg-[#F6F7FB] p-1 rounded-[9px] border border-[#ECEEF5] shrink-0">
          <button
            type="button"
            onClick={() => setTab("dividends")}
            className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
              tab === "dividends"
                ? "bg-white text-[#6741D9] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                : "text-[#8A94A6] hover:text-[#1A1D29]"
            }`}
          >
            Dividends
          </button>
          <button
            type="button"
            onClick={() => setTab("realized")}
            className={`px-2.5 py-1 rounded-[7px] text-[11.5px] font-medium transition-all ${
              tab === "realized"
                ? "bg-white text-[#0CA678] shadow-[0_1px_4px_rgba(24,39,75,0.08)]"
                : "text-[#8A94A6] hover:text-[#1A1D29]"
            }`}
          >
            Realized
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
        {tab === "dividends" ? (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-white z-10 border-b border-[#F0F2F7]">
              <tr className="text-[11px] font-medium text-[#8A94A6]">
                <th className="py-2.5 pl-5 pr-3">Stock</th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDivSort("totalDividend")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      divSortKey === "totalDividend"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Total Div
                    {renderIcon(divSortKey === "totalDividend", divSortDir)}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleDivSort("sharePct")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      divSortKey === "sharePct"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Share
                    {renderIcon(divSortKey === "sharePct", divSortDir)}
                  </button>
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">
                  <button
                    type="button"
                    onClick={() => handleDivSort("grossYieldPct")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      divSortKey === "grossYieldPct"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Yield %
                    {renderIcon(divSortKey === "grossYieldPct", divSortDir)}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F7] text-[12.5px]">
              {sortedDividends.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-10 text-center text-[#8A94A6] text-[12.5px]"
                  >
                    No dividend payouts in this period.
                  </td>
                </tr>
              ) : (
                sortedDividends.map((s) => (
                  <tr
                    key={s.stock}
                    className="hover:bg-[#F9FAFD] transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-[#1A1D29]">
                        {s.stock}
                      </div>
                      <div className="text-[10.5px] text-[#8A94A6] tabular-nums">
                        {s.payoutCount} payout{s.payoutCount > 1 ? "s" : ""}
                        {s.investedBase > 0
                          ? ` · Base ${formatLKR(s.investedBase, true)}`
                          : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-[#1A1D29] tabular-nums whitespace-nowrap">
                      {formatLKR(s.totalDividend, compact)}
                    </td>
                    <td className="py-3 px-3 text-right text-[#5A6478] tabular-nums whitespace-nowrap">
                      {formatPct(s.sharePct, false)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right tabular-nums whitespace-nowrap">
                      {s.grossYieldPct > 0 ? (
                        <span className="inline-flex items-center rounded-md bg-[#F3F0FF] px-2 py-0.5 text-[11px] font-semibold text-[#6741D9]">
                          {formatPct(s.grossYieldPct, false)}
                        </span>
                      ) : (
                        <span className="text-[#C1C9DB]">—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-white z-10 border-b border-[#F0F2F7]">
              <tr className="text-[11px] font-medium text-[#8A94A6]">
                <th className="py-2.5 pl-5 pr-3">
                  <button
                    type="button"
                    onClick={() => handleRealSort("sellDate")}
                    className={`inline-flex items-center gap-1 hover:text-[#1A1D29] transition-colors ${
                      realSortKey === "sellDate"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Stock
                    {renderIcon(realSortKey === "sellDate", realSortDir)}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleRealSort("absoluteGain")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      realSortKey === "absoluteGain"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Gain / Loss
                    {renderIcon(realSortKey === "absoluteGain", realSortDir)}
                  </button>
                </th>
                <th className="py-2.5 px-3 text-right">
                  <button
                    type="button"
                    onClick={() => handleRealSort("returnPct")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      realSortKey === "returnPct"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Return
                    {renderIcon(realSortKey === "returnPct", realSortDir)}
                  </button>
                </th>
                <th className="py-2.5 pl-3 pr-5 text-right">
                  <button
                    type="button"
                    onClick={() => handleRealSort("annualPct")}
                    className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                      realSortKey === "annualPct"
                        ? "text-[#3B5BDB] font-semibold"
                        : ""
                    }`}
                  >
                    Annual %
                    {renderIcon(realSortKey === "annualPct", realSortDir)}
                  </button>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0F2F7] text-[12.5px]">
              {sortedRealized.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="py-10 text-center text-[#8A94A6] text-[12.5px]"
                  >
                    No closed trades recorded in this period.
                  </td>
                </tr>
              ) : (
                sortedRealized.map((t) => (
                  <tr
                    key={t.id}
                    className="hover:bg-[#F9FAFD] transition-colors"
                  >
                    <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                      <div className="font-semibold text-[#1A1D29]">
                        {t.stock}
                      </div>
                      <div className="text-[10.5px] text-[#8A94A6] tabular-nums">
                        {formatShortDate(t.buyDate)} → {formatShortDate(t.sellDate)}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                      <span
                        className={`font-semibold ${
                          t.absoluteGain >= 0
                            ? "text-[#0CA678]"
                            : "text-[#E03131]"
                        }`}
                      >
                        {formatSignedLKR(t.absoluteGain, compact)}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap text-[#5A6478]">
                      {formatPct(t.returnPct)}
                    </td>
                    <td className="py-3 pl-3 pr-5 text-right tabular-nums whitespace-nowrap">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          t.annualPct >= 0
                            ? "bg-[#E6FCF5] text-[#0CA678]"
                            : "bg-[#FFEAEA] text-[#E03131]"
                        }`}
                      >
                        {formatPct(t.annualPct)}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
