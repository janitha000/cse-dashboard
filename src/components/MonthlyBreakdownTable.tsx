"use client";

import React from "react";
import type { MonthlyOverviewRow } from "@/lib/analytics";
import { formatLKR, formatPct, formatSignedLKR } from "@/lib/format";

interface MonthlyBreakdownTableProps {
  rows: MonthlyOverviewRow[];
  compact: boolean;
}

export function MonthlyBreakdownTable({
  rows,
  compact,
}: MonthlyBreakdownTableProps) {
  const reversed = [...rows].reverse();

  return (
    <div className="beta-card flex flex-col overflow-hidden">
      <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
            Monthly Breakdown
          </h2>
          <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
            Growth, realized gains & dividends per month
          </p>
        </div>
        <span className="text-[11px] font-medium text-[#8A94A6] tabular-nums">
          {rows.length} {rows.length === 1 ? "month" : "months"}
        </span>
      </div>

      <div className="overflow-x-auto max-h-[340px] overflow-y-auto">
        <table className="w-full text-left border-collapse">
          <thead className="sticky top-0 bg-white z-10 border-b border-[#F0F2F7]">
            <tr className="text-[11px] font-medium text-[#8A94A6]">
              <th className="py-2.5 pl-5 pr-3">Month</th>
              <th className="py-2.5 px-3 text-right">Portfolio Val</th>
              <th className="py-2.5 px-3 text-right">Organic Growth</th>
              <th className="py-2.5 px-3 text-right">Realized</th>
              <th className="py-2.5 px-3 text-right">Dividends</th>
              <th className="py-2.5 pl-3 pr-5 text-right">Net Cash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F7] text-[12.5px]">
            {reversed.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-[#8A94A6] text-[12.5px]"
                >
                  No monthly data in this period.
                </td>
              </tr>
            ) : (
              reversed.map((row) => (
                <tr
                  key={row.yearMonth}
                  className="hover:bg-[#F9FAFD] transition-colors"
                >
                  <td className="py-3 pl-5 pr-3 whitespace-nowrap">
                    <div className="font-semibold text-[#1A1D29]">
                      {row.label}
                    </div>
                    <div className="text-[10.5px] text-[#8A94A6]">
                      FY {row.financialYear}
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    <div className="font-semibold text-[#1A1D29]">
                      {row.hasValuation
                        ? formatLKR(row.portfolioValue, compact)
                        : "—"}
                    </div>
                    {row.investedCost > 0 && (
                      <div className="text-[10.5px] text-[#8A94A6]">
                        Cost {formatLKR(row.investedCost, true)}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {row.hasValuation ? (
                      <div className="inline-flex flex-col items-end">
                        <span
                          className={`font-semibold ${
                            row.organicGrowth >= 0
                              ? "text-[#0CA678]"
                              : "text-[#E03131]"
                          }`}
                        >
                          {formatSignedLKR(row.organicGrowth, compact)}
                        </span>
                        <span
                          className={`mt-0.5 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            row.organicGrowthPct >= 0
                              ? "bg-[#E6FCF5] text-[#0CA678]"
                              : "bg-[#FFEAEA] text-[#E03131]"
                          }`}
                        >
                          {formatPct(row.organicGrowthPct)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[#8A94A6]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {row.realizedGain !== 0 ? (
                      <span
                        className={`font-semibold ${
                          row.realizedGain >= 0
                            ? "text-[#0CA678]"
                            : "text-[#E03131]"
                        }`}
                      >
                        {formatSignedLKR(row.realizedGain, compact)}
                      </span>
                    ) : (
                      <span className="text-[#C1C9DB]">—</span>
                    )}
                  </td>
                  <td className="py-3 px-3 text-right tabular-nums whitespace-nowrap">
                    {row.dividends > 0 ? (
                      <span className="font-semibold text-[#6741D9]">
                        {formatLKR(row.dividends, compact)}
                      </span>
                    ) : (
                      <span className="text-[#C1C9DB]">—</span>
                    )}
                  </td>
                  <td className="py-3 pl-3 pr-5 text-right tabular-nums whitespace-nowrap">
                    {row.netCashReturn !== 0 ? (
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11.5px] font-semibold ${
                          row.netCashReturn >= 0
                            ? "bg-[#EEF2FF] text-[#3B5BDB]"
                            : "bg-[#FFEAEA] text-[#E03131]"
                        }`}
                      >
                        {formatSignedLKR(row.netCashReturn, compact)}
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
      </div>
    </div>
  );
}
