"use client";

import React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import type { ComputedDividendStock } from "@/lib/analytics";
import { formatLKR, formatPct, formatSignedLKR } from "@/lib/format";

interface CashReturnCardProps {
  totalRealizedGain: number;
  totalDividends: number;
  netCashReturn: number;
  topDividendStocks: ComputedDividendStock[];
  compact: boolean;
}

export function CashReturnCard({
  totalRealizedGain,
  totalDividends,
  netCashReturn,
  topDividendStocks,
  compact,
}: CashReturnCardProps) {
  const ringData = [
    {
      name: "Realized Gains",
      value: Math.max(0, Math.abs(totalRealizedGain)),
      raw: totalRealizedGain,
      color: totalRealizedGain >= 0 ? "#20C997" : "#FA5252",
    },
    {
      name: "Dividends",
      value: Math.max(0, totalDividends),
      raw: totalDividends,
      color: "#7950F2",
    },
  ];

  const hasData = ringData.some((d) => d.value > 0);
  const top5 = topDividendStocks.slice(0, 4);

  return (
    <div className="beta-card flex flex-col justify-between">
      <div className="px-5 pt-4 pb-3 border-b border-[#F0F2F7] flex items-center justify-between">
        <div>
          <h2 className="text-[14.5px] font-semibold text-[#1A1D29]">
            Cash Return Mix
          </h2>
          <p className="text-[11.5px] text-[#8A94A6] mt-0.5">
            Realized gains + dividends collected
          </p>
        </div>
        <span className="inline-flex items-center rounded-md bg-[#EEF2FF] px-2 py-0.5 text-[11px] font-semibold text-[#3B5BDB]">
          Cashflow
        </span>
      </div>

      {/* Concentric Donut Ring */}
      <div className="px-5 pt-3 pb-2 flex items-center justify-center relative h-[155px]">
        {hasData ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={ringData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={66}
                  paddingAngle={4}
                  cornerRadius={8}
                  stroke="none"
                >
                  {ringData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const item = payload[0].payload;
                    return (
                      <div className="beta-tooltip px-3 py-2 text-[12px]">
                        <p className="text-[11px] text-[#8A94A6]">{item.name}</p>
                        <p className="font-bold text-[#1A1D29] tabular-nums">
                          {formatSignedLKR(item.raw, compact)}
                        </p>
                      </div>
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="text-[10.5px] font-medium text-[#8A94A6]">
                Net Cash
              </span>
              <span className="text-[16px] font-bold text-[#1A1D29] tabular-nums mt-0.5">
                {formatLKR(netCashReturn, true)}
              </span>
            </div>
          </>
        ) : (
          <p className="text-[12.5px] text-[#8A94A6]">No cash return recorded</p>
        )}
      </div>

      {/* 2-Column Hairline-Divided Metric Strip */}
      <div className="grid grid-cols-2 border-y border-[#F0F2F7] divide-x divide-[#F0F2F7]">
        <div className="px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-2 h-2 rounded-full ${
                totalRealizedGain >= 0 ? "bg-[#20C997]" : "bg-[#FA5252]"
              }`}
            />
            <span className="text-[11px] text-[#8A94A6]">Realized G/L</span>
          </div>
          <p className="text-[13.5px] font-bold text-[#1A1D29] mt-0.5 tabular-nums">
            {formatSignedLKR(totalRealizedGain, compact)}
          </p>
        </div>
        <div className="px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-[#7950F2]" />
            <span className="text-[11px] text-[#8A94A6]">Dividends</span>
          </div>
          <p className="text-[13.5px] font-bold text-[#1A1D29] mt-0.5 tabular-nums">
            {formatLKR(totalDividends, compact)}
          </p>
        </div>
      </div>

      {/* Top Dividend Payers Mini-List with 4px BetaCRM Progress Bars */}
      <div className="px-5 py-3 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11.5px] font-semibold text-[#1A1D29]">
            Top Dividend Payers
          </span>
          <span className="text-[10.5px] text-[#8A94A6]">Net Yield (15% tax)</span>
        </div>

        {top5.length === 0 ? (
          <p className="text-[12px] text-[#8A94A6] py-2">No dividends yet.</p>
        ) : (
          top5.map((stock) => (
            <div key={stock.stock} className="space-y-1">
              <div className="flex items-center justify-between text-[12px]">
                <span className="font-semibold text-[#1A1D29]">
                  {stock.stock}
                </span>
                <div className="flex items-center gap-2 tabular-nums">
                  <span className="font-medium text-[#1A1D29]">
                    {formatLKR(stock.totalDividend, compact)}
                  </span>
                  {stock.netYieldPct > 0 && (
                    <span className="rounded bg-[#F3F0FF] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#6741D9]">
                      {formatPct(stock.netYieldPct, false)}
                    </span>
                  )}
                </div>
              </div>
              <div className="h-[4px] w-full rounded-full bg-[#F0F2F7] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#3B5BDB]"
                  style={{ width: `${Math.min(100, Math.max(4, stock.sharePct))}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
