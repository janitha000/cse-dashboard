"use client";

import React from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

type Tone = "cobalt" | "mint" | "amber" | "violet" | "coral" | "cyan";

const TONE_MAP: Record<Tone, { bg: string; icon: string }> = {
  cobalt: { bg: "bg-[#EEF2FF]", icon: "text-[#3B5BDB]" },
  mint: { bg: "bg-[#E6FCF5]", icon: "text-[#0CA678]" },
  amber: { bg: "bg-[#FFF8E6]", icon: "text-[#D97706]" },
  violet: { bg: "bg-[#F3F0FF]", icon: "text-[#6741D9]" },
  coral: { bg: "bg-[#FFEAEA]", icon: "text-[#E03131]" },
  cyan: { bg: "bg-[#E3FAFC]", icon: "text-[#0C8599]" },
};

interface KpiCardProps {
  label: string;
  value: string;
  deltaText?: string;
  deltaPositive?: boolean;
  showDeltaArrow?: boolean;
  subtitle: string;
  tone: Tone;
  icon: React.ReactNode;
}

export function KpiCard({
  label,
  value,
  deltaText,
  deltaPositive = true,
  showDeltaArrow = true,
  subtitle,
  tone,
  icon,
}: KpiCardProps) {
  const palette = TONE_MAP[tone];

  return (
    <div className="beta-card px-5 py-4 flex items-center justify-between gap-3 transition-shadow hover:shadow-[0_6px_20px_rgba(24,39,75,0.07)]">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] font-medium text-[#8A94A6] truncate">
          {label}
        </p>

        <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
          <span className="text-[22px] font-bold tracking-tight text-[#1A1D29] tabular-nums leading-none">
            {value}
          </span>
          {deltaText && (
            <span
              className={`inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                deltaPositive
                  ? "bg-[#E6FCF5] text-[#0CA678]"
                  : "bg-[#FFEAEA] text-[#E03131]"
              }`}
            >
              {showDeltaArrow &&
                (deltaPositive ? (
                  <ArrowUpRight className="w-3 h-3" />
                ) : (
                  <ArrowDownRight className="w-3 h-3" />
                ))}
              {deltaText}
            </span>
          )}
        </div>

        <p className="mt-1.5 text-[11.5px] text-[#8A94A6] truncate tabular-nums">
          {subtitle}
        </p>
      </div>

      <div
        className={`w-10 h-10 shrink-0 rounded-[9px] flex items-center justify-center ${palette.bg} ${palette.icon}`}
      >
        {icon}
      </div>
    </div>
  );
}
