import Link from "next/link"
import type { ReactNode } from "react"
import {
  dashboardInsightMetricNegativeClass,
  dashboardInsightMetricNeutralClass,
  dashboardInsightMetricPositiveClass,
  dashboardWidgetSectionTitleClass,
} from "@/app/components/dashboard/dashboardInsightStyles"
import { cn } from "@/app/components/ui/cn"
import { formatDecimal, formatRR } from "@/lib/formatDisplay"
import type { PeriodTradeStats } from "@/lib/periodTradeStats"
import { formatHoldDurationSeconds } from "@/lib/tradeTimingDisplay"

type MetricTone = "positive" | "negative" | "neutral"

function toneForSigned(value: number | null | undefined): MetricTone | undefined {
  if (value == null || !Number.isFinite(value) || value === 0) return undefined
  return value > 0 ? "positive" : "negative"
}

function MetricRow({
  label,
  value,
  tone,
  variant,
}: {
  label: string
  value: string
  tone?: MetricTone
  variant: "legacy" | "calendarV2"
}) {
  if (variant === "calendarV2") {
    const valueClass =
      tone === "positive"
        ? "tt-calendar-v2-stats-value tt-calendar-v2-stats-value--pos"
        : tone === "negative"
          ? "tt-calendar-v2-stats-value tt-calendar-v2-stats-value--neg"
          : "tt-calendar-v2-stats-value"
    return (
      <div className="flex min-w-0 items-baseline justify-between gap-2">
        <span className="tt-calendar-v2-stats-label truncate">{label}</span>
        <span className={cn(valueClass, "shrink-0 tabular-nums")}>{value}</span>
      </div>
    )
  }

  const valueClass =
    tone === "positive"
      ? dashboardInsightMetricPositiveClass
      : tone === "negative"
        ? dashboardInsightMetricNegativeClass
        : dashboardInsightMetricNeutralClass

  return (
    <div className="flex min-w-0 items-baseline justify-between gap-2">
      <span className="truncate text-[11px] text-gray-400 md:text-xs">{label}</span>
      <span className={cn(valueClass, "shrink-0 tabular-nums text-[11px] md:text-xs")}>
        {value}
      </span>
    </div>
  )
}

function Section({
  title,
  children,
  variant,
  withDivider,
}: {
  title: string
  children: ReactNode
  variant: "legacy" | "calendarV2"
  withDivider?: boolean
}) {
  if (variant === "calendarV2") {
    return (
      <section
        className={cn(
          "tt-calendar-v2-stats-section",
          withDivider && "tt-calendar-v2-stats-section--divider"
        )}
      >
        <h4 className="tt-calendar-v2-stats-section-title">{title}</h4>
        <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">{children}</div>
      </section>
    )
  }

  return (
    <div>
      <h4 className={cn(dashboardWidgetSectionTitleClass, "mb-1.5")}>{title}</h4>
      <div className="grid grid-cols-2 gap-x-3 gap-y-1">{children}</div>
    </div>
  )
}

function formatMoney(value: number | null | undefined, formatPNL: (n: number) => string) {
  if (value == null || !Number.isFinite(value)) return "—"
  return formatPNL(value)
}

function formatCount(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—"
  return String(Math.round(value))
}

function formatPct(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—"
  return `${value.toFixed(1)}%`
}

function formatProfitFactor(stats: PeriodTradeStats) {
  if (stats.profitFactorInfinite) return "∞"
  if (stats.profitFactor == null || !Number.isFinite(stats.profitFactor)) return "—"
  if (stats.profitFactor === 0 && stats.winningTrades === 0) return "—"
  return formatDecimal(stats.profitFactor, 2)
}

function formatContracts(value: number | null | undefined) {
  if (value == null || !Number.isFinite(value)) return "—"
  return formatDecimal(value, 2)
}

export default function CalendarMonthlyStats({
  stats,
  formatPNL,
  hasAnyTrades,
  loading = false,
  error = null,
  variant = "legacy",
}: {
  stats: PeriodTradeStats
  formatPNL: (value: number) => string
  hasAnyTrades: boolean
  loading?: boolean
  error?: string | null
  variant?: "legacy" | "calendarV2"
}) {
  const emptyClass =
    variant === "calendarV2" ? "tt-calendar-v2-muted text-sm" : "text-gray-400"
  const addLinkClass =
    variant === "calendarV2"
      ? "text-sm font-medium text-[color:var(--tt-text-link)] hover:text-[color:var(--tt-accent-hover)]"
      : "inline-block text-sm font-medium text-blue-300 hover:text-blue-200"

  if (loading) {
    return (
      <p className={emptyClass} role="status" aria-live="polite">
        Loading statistics…
      </p>
    )
  }

  if (error) {
    return (
      <p
        className={
          variant === "calendarV2"
            ? "text-sm text-[color:var(--tt-negative)]"
            : "text-sm text-[color:var(--tt-negative)]"
        }
        role="alert"
      >
        {error}
      </p>
    )
  }

  if (stats.totalTrades === 0) {
    return (
      <div className="space-y-2 text-sm">
        <p className={emptyClass}>
          {hasAnyTrades ? "No trades this month" : "No trades yet"}
        </p>
        {!hasAnyTrades ? (
          <Link href="/app" className={addLinkClass}>
            Add Trade →
          </Link>
        ) : null}
      </div>
    )
  }

  const money = (value: number | null | undefined) => formatMoney(value, formatPNL)
  const holdLabel =
    stats.avgHoldSeconds != null
      ? formatHoldDurationSeconds(Math.round(stats.avgHoldSeconds)) ?? "—"
      : "—"

  const wrapClass =
    variant === "calendarV2"
      ? "tt-calendar-v2-stats-body space-y-4"
      : "max-h-[min(28rem,55vh)] space-y-3 overflow-y-auto pr-0.5 [scrollbar-width:thin]"

  const row = (props: Omit<Parameters<typeof MetricRow>[0], "variant">) => (
    <MetricRow {...props} variant={variant} />
  )

  const section = (
    title: string,
    children: ReactNode,
    withDivider?: boolean
  ) => (
    <Section title={title} variant={variant} withDivider={withDivider}>
      {children}
    </Section>
  )

  return (
    <div className={wrapClass}>
      {section("Performance", (
        <>
          {row({ label: "Total Trades", value: formatCount(stats.totalTrades) })}
          {row({ label: "Win Rate", value: formatPct(stats.winRate) })}
          {row({ label: "Winning", value: formatCount(stats.winningTrades) })}
          {row({ label: "Losing", value: formatCount(stats.losingTrades) })}
          {row({
            label: "Total P&L",
            value: money(stats.totalPnl),
            tone: toneForSigned(stats.totalPnl),
          })}
          {row({
            label: "Avg Daily P&L",
            value: money(stats.consistency.avgDailyPnl),
            tone: toneForSigned(stats.consistency.avgDailyPnl),
          })}
          {row({
            label: "Avg Trade P&L",
            value: money(stats.avgTradePnl),
            tone: toneForSigned(stats.avgTradePnl),
          })}
          {row({
            label: "Best Trade",
            value: money(stats.bestTrade),
            tone: toneForSigned(stats.bestTrade),
          })}
          {row({
            label: "Worst Trade",
            value: money(stats.worstTrade),
            tone: toneForSigned(stats.worstTrade),
          })}
        </>
      ))}
      {section(
        "Risk",
        (
          <>
            {row({ label: "Profit Factor", value: formatProfitFactor(stats) })}
            {row({ label: "Avg RR", value: formatRR(stats.avgRR) })}
            {row({ label: "Total RR", value: formatRR(stats.totalRR) })}
            {row({
              label: "Avg Win",
              value: money(stats.avgWin),
              tone: toneForSigned(stats.avgWin),
            })}
            {row({
              label: "Avg Loss",
              value: money(stats.avgLoss),
              tone: toneForSigned(stats.avgLoss),
            })}
            {row({
              label: "Largest Win",
              value: money(stats.largestWin),
              tone: toneForSigned(stats.largestWin),
            })}
            {row({
              label: "Largest Loss",
              value: money(stats.largestLoss),
              tone: toneForSigned(stats.largestLoss),
            })}
          </>
        ),
        true
      )}
      {section(
        "Execution",
        (
          <>
            {row({
              label: "Long Trades",
              value: stats.hasDirectionData
                ? formatCount(stats.longTrades)
                : "—",
            })}
            {row({
              label: "Short Trades",
              value: stats.hasDirectionData
                ? formatCount(stats.shortTrades)
                : "—",
            })}
            {row({ label: "Avg Hold", value: holdLabel })}
            {row({
              label: "Avg Contracts",
              value: stats.hasContractData
                ? formatContracts(stats.avgContracts)
                : "—",
            })}
            {row({
              label: "Total Contracts",
              value: stats.hasContractData
                ? formatContracts(stats.totalContracts)
                : "—",
            })}
          </>
        ),
        true
      )}
      {section(
        "Consistency",
        (
          <>
            {row({
              label: "Green Days",
              value: formatCount(stats.consistency.greenDays),
              tone: stats.consistency.greenDays > 0 ? "positive" : undefined,
            })}
            {row({
              label: "Red Days",
              value: formatCount(stats.consistency.redDays),
              tone: stats.consistency.redDays > 0 ? "negative" : undefined,
            })}
            {row({
              label: "Break-even",
              value: formatCount(stats.consistency.breakEvenDays),
            })}
            {row({
              label: "Best Day",
              value: money(stats.consistency.bestDayPnl),
              tone: toneForSigned(stats.consistency.bestDayPnl),
            })}
            {row({
              label: "Worst Day",
              value: money(stats.consistency.worstDayPnl),
              tone: toneForSigned(stats.consistency.worstDayPnl),
            })}
            {row({
              label: "Win Streak",
              value: formatCount(stats.longestWinStreak),
            })}
            {row({
              label: "Loss Streak",
              value: formatCount(stats.longestLossStreak),
            })}
          </>
        ),
        true
      )}
    </div>
  )
}
