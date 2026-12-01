"use client"

import {
  formatOptionalPsychologyMoney,
  formatPsychologyWinRate,
} from "@/lib/psychology/reports/format"
import type { PsychologyGroupMetrics } from "@/lib/psychology/reports/types"

type PsychologyAnalyticsMetricsRowProps = {
  label: string
  metrics: PsychologyGroupMetrics
  highlight?: boolean
  variant?: "legacy" | "v2"
}

export default function PsychologyAnalyticsMetricsRow({
  label,
  metrics,
  highlight = false,
  variant = "legacy",
}: PsychologyAnalyticsMetricsRowProps) {
  if (metrics.tradeCount < 5) return null
  const average = formatOptionalPsychologyMoney(metrics.averagePnL)
  const winRate = metrics.winRate == null ? null : formatPsychologyWinRate(metrics.winRate)

  if (variant === "v2") {
    return (
      <article
        className={`tt-psych-v2-metrics-row ${
          highlight ? "tt-psych-v2-metrics-row--highlight" : ""
        }`}
      >
        <p className="tt-psych-v2-metrics-row-label">{label}</p>
        <p className="tt-psych-v2-metrics-row-stats">
          {winRate ? <span>{winRate} win rate</span> : null}
          {winRate && average ? <span> · </span> : null}
          {average ? <span>{average} avg</span> : null}
        </p>
      </article>
    )
  }

  return (
    <article
      className={`flex flex-wrap items-baseline justify-between gap-2 rounded-xl border border-white/10 px-4 py-3 max-md:px-3 ${
        highlight ? "bg-blue-500/10" : "bg-white/5"
      }`}
    >
      <p className="text-sm font-semibold text-white">{label}</p>
      <p className="text-sm tabular-nums text-gray-200">
        {winRate ? <span>{winRate} win rate</span> : null}
        {winRate && average ? <span className="text-gray-500"> · </span> : null}
        {average ? <span>{average} avg</span> : null}
      </p>
    </article>
  )
}