"use client"

import {
  Activity,
  ArrowLeftRight,
  BarChart3,
  Calendar,
  Gauge,
  ShieldAlert,
  Sparkles,
  Target,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import type { CSSProperties, ReactNode } from "react"
import type { DashboardInsightTone } from "@/lib/analytics/dashboardClientInsights"
import { formatCurrency } from "@/lib/formatCurrency"
import {
  PerformanceInsightLine,
  PositiveInsightLine,
  NegativeInsightLine,
  WarningInsightLine,
} from "./DashboardInsightHighlight"

export function insightToneCssVar(tone: DashboardInsightTone): string {
  if (tone === "positive") return "var(--tt-positive)"
  if (tone === "negative") return "var(--tt-negative)"
  if (tone === "warning") return "var(--tt-warning, #e3b341)"
  return "var(--tt-accent)"
}

function insightIcon(tone: DashboardInsightTone, title: string): LucideIcon {
  const lower = title.toLowerCase()
  if (tone === "warning" || lower.includes("warning") || lower.includes("streak"))
    return TriangleAlert
  if (tone === "negative" || lower.includes("risk") || lower.includes("weakest"))
    return ShieldAlert
  if (lower.includes("session") || lower.includes("weekday")) return Calendar
  if (lower.includes("market") || lower.includes("symbol")) return BarChart3
  if (lower.includes("direction")) return ArrowLeftRight
  if (lower.includes("strategy") || lower.includes("edge")) return Target
  if (lower.includes("reward")) return Gauge
  return tone === "positive" ? Sparkles : Activity
}

export function DashboardInsightSection({
  title,
  children,
  className = "",
}: {
  title: string
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`tt-dash-insight-panel ${className}`.trim()}>
      <h3 className="tt-dash-insight-panel-title">{title}</h3>
      <div className="tt-dash-insight-panel-body">{children}</div>
    </section>
  )
}

export function DashboardInsightEmpty({
  children,
  compact,
}: {
  children: ReactNode
  compact?: boolean
}) {
  return (
    <p
      className={
        compact
          ? "tt-dash-insight-empty tt-dash-insight-empty--compact"
          : "tt-dash-insight-empty"
      }
    >
      {children}
    </p>
  )
}

export function DashboardInsightRow({
  title,
  tone,
  children,
  metric,
}: {
  title: string
  tone: DashboardInsightTone
  children: ReactNode
  metric?: string
}) {
  const stroke = insightToneCssVar(tone)
  const Icon = insightIcon(tone, title)

  return (
    <div
      className="tt-dash-insight-row"
      style={
        {
          "--tt-dash-insight-accent": stroke,
        } as CSSProperties
      }
    >
      <span className="tt-dash-insight-row-icon" aria-hidden>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="tt-dash-insight-row-title">{title}</p>
        <p className="tt-dash-insight-row-body">{children}</p>
        {metric ? (
          <p className="tt-dash-insight-row-metric tabular-nums">{metric}</p>
        ) : null}
      </div>
    </div>
  )
}

export function DashboardInsightBodyFromText({
  text,
  tone,
}: {
  text: string
  tone: DashboardInsightTone
}) {
  if (tone === "warning") return <WarningInsightLine text={text} />
  if (tone === "negative") return <NegativeInsightLine text={text} />
  if (tone === "positive") return <PositiveInsightLine text={text} />
  return <PerformanceInsightLine text={text} />
}

export function DashboardBestStrategyCard({
  strategy,
  trades,
  winRate,
  totalPnL,
}: {
  strategy: string
  trades: number
  winRate: number
  totalPnL: number
}) {
  const positive = totalPnL > 0
  const negative = totalPnL < 0
  return (
    <div
      className="tt-dash-insight-strategy"
      data-tone={positive ? "positive" : negative ? "negative" : "neutral"}
    >
      <p className="tt-dash-insight-strategy-kicker">Best performing strategy</p>
      <p className="tt-dash-insight-strategy-name">{strategy}</p>
      <div className="tt-dash-insight-strategy-metrics">
        <span
          className={
            positive
              ? "font-semibold text-[color:var(--tt-positive)]"
              : negative
                ? "font-semibold text-[color:var(--tt-negative)]"
                : "font-semibold text-[color:var(--tt-text)]"
          }
        >
          {formatCurrency(totalPnL)}
        </span>
        <span className="tt-dash-insight-strategy-meta">
          {winRate.toFixed(0)}% WR
        </span>
        <span className="tt-dash-insight-strategy-meta">{trades} trades</span>
      </div>
    </div>
  )
}