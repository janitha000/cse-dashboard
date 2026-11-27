"use client";

import React, { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import type { MonthlyOverviewRow } from "@/lib/analytics";
import { formatLKR, formatPct, formatSignedLKR } from "@/lib/format";

type SortKey =
  | "yearMonth"
  | "portfolioValue"
  | "organicGrowth"
  | "realizedGain"
  | "dividends"
  | "netCashReturn";

type SortDir = "asc" | "desc";

interface MonthlyBreakdownTableProps {
  rows: MonthlyOverviewRow[];
  compact: boolean;
}

export function MonthlyBreakdownTable({
  rows,
  compact,
}: MonthlyBreakdownTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("yearMonth");
  const [sortDir, setSortDir] = useState<SortDir>("desc");

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
    } else {
      setSortKey(key);
      setSortDir("desc");
    }
  };

  const sortedRows = useMemo(() => {
    const copy = [...rows];
    copy.sort((a, b) => {
      if (sortKey === "yearMonth") {
        const cmp = a.yearMonth.localeCompare(b.yearMonth);
        return sortDir === "asc" ? cmp : -cmp;
      }
      const valA = a[sortKey];
      const valB = b[sortKey];
      return sortDir === "asc" ? valA - valB : valB - valA;
    });
    return copy;
  }, [rows, sortKey, sortDir]);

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
              <th className="py-2.5 pl-5 pr-3">
                <button
                  type="button"
                  onClick={() => handleSort("yearMonth")}
                  className={`inline-flex items-center gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "yearMonth" ? "text-[#3B5BDB] font-semibold" : ""
                  }`}
                >
                  Month
                  <SortIcon col="yearMonth" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("portfolioValue")}
                  className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "portfolioValue"
                      ? "text-[#3B5BDB] font-semibold"
                      : ""
                  }`}
                >
                  Portfolio Val
                  <SortIcon col="portfolioValue" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("organicGrowth")}
                  className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "organicGrowth"
                      ? "text-[#3B5BDB] font-semibold"
                      : ""
                  }`}
                >
                  Organic Growth
                  <SortIcon col="organicGrowth" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("realizedGain")}
                  className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "realizedGain"
                      ? "text-[#3B5BDB] font-semibold"
                      : ""
                  }`}
                >
                  Realized
                  <SortIcon col="realizedGain" />
                </button>
              </th>
              <th className="py-2.5 px-3 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("dividends")}
                  className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "dividends" ? "text-[#3B5BDB] font-semibold" : ""
                  }`}
                >
                  Dividends
                  <SortIcon col="dividends" />
                </button>
              </th>
              <th className="py-2.5 pl-3 pr-5 text-right">
                <button
                  type="button"
                  onClick={() => handleSort("netCashReturn")}
                  className={`inline-flex items-center justify-end gap-1 hover:text-[#1A1D29] transition-colors ${
                    sortKey === "netCashReturn"
                      ? "text-[#3B5BDB] font-semibold"
                      : ""
                  }`}
                >
                  Net Cash
                  <SortIcon col="netCashReturn" />
                </button>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F2F7] text-[12.5px]">
            {sortedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="py-10 text-center text-[#8A94A6] text-[12.5px]"
                >
                  No monthly data in this period.
                </td>
              </tr>
            ) : (
              sortedRows.map((row) => (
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
