"use client"

import { formatCurrency } from "@/lib/formatCurrency"
import { DASHBOARD_CHART_ACTIVITY_EPSILON } from "./dashboardChartVisualUtils"

type Props = {
  title: string
  value: number
  tradeCount: number
  winRate: number | null
  className?: string
}

function toneClass(value: number): string {
  if (value > DASHBOARD_CHART_ACTIVITY_EPSILON) {
    return "text-[color:var(--tt-positive)]"
  }
  if (value < -DASHBOARD_CHART_ACTIVITY_EPSILON) {
    return "text-[color:var(--tt-negative)]"
  }
  return "text-[color:var(--tt-text-secondary)]"
}

export default function DashboardChartBarInspectTooltip({
  title,
  value,
  tradeCount,
  winRate,
  className = "",
}: Props) {
  const statsLine =
    tradeCount > 0
      ? winRate != null
        ? `${tradeCount} trades · ${Math.round(winRate)}% win rate`
        : `${tradeCount} trades`
      : null

  return (
    <div
      className={`pointer-events-none z-20 rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] px-2.5 py-2 shadow-[var(--tt-shadow-card)] ${className}`}
      role="tooltip"
    >
      <p className="text-[length:var(--tt-font-caption)] font-semibold text-[color:var(--tt-text)]">
        {title}
      </p>
      <p
        className={`mt-0.5 text-[length:var(--tt-font-caption)] font-semibold tabular-nums ${toneClass(value)}`}
      >
        {formatCurrency(value)}
      </p>
      {statsLine ? (
        <p className="mt-0.5 text-[11px] text-[color:var(--tt-text-muted)]">
          {statsLine}
        </p>
      ) : null}
    </div>
  )
}