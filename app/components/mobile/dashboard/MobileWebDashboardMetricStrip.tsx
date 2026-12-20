"use client"

import type { MobileWebDashboardChip } from "@/lib/mobileWebDashboard"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_PRIMARY_CLASS,
} from "@/lib/webAppearance/semanticColorContract"

type MobileWebDashboardMetricStripProps = {
  chips: MobileWebDashboardChip[]
}

function toneClass(tone: MobileWebDashboardChip["tone"]) {
  if (tone === "positive") return TT_FINANCIAL_POSITIVE_CLASS
  if (tone === "negative") return TT_FINANCIAL_NEGATIVE_CLASS
  return TT_TEXT_PRIMARY_CLASS
}

export default function MobileWebDashboardMetricStrip({
  chips,
}: MobileWebDashboardMetricStripProps) {
  if (chips.length === 0) return null

  return (
    <div
      className="flex w-full overflow-hidden rounded-[14px] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)]"
      data-testid="dashboard-mobile-metric-strip"
    >
      {chips.map((chip, index) => (
        <div
          key={chip.id}
          className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 py-2 ${
            index > 0 ? "border-l border-[color:var(--tt-border-subtle)]" : ""
          }`}
        >
          <p className="max-w-full text-center text-[9px] leading-[1.15] text-[color:var(--tt-text-secondary)]">
            {chip.label}
          </p>
          <p
            className={`max-w-full truncate text-center text-[12px] font-semibold leading-tight tabular-nums ${toneClass(chip.tone)}`}
          >
            {chip.value}
          </p>
        </div>
      ))}
    </div>
  )
}