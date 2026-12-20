"use client"

import type { ReactNode } from "react"
import dynamic from "next/dynamic"
import type { EquityChartPoint } from "@/app/components/dashboard/DashboardEquityCurve"
import { formatCurrency } from "@/lib/formatCurrency"
import { formatProfitFactor, formatRR } from "@/lib/formatDisplay"
import {
  dashboardSignedPnlKpiClass,
  formatDashboardWorstDayDisplay,
} from "@/lib/dashboardDailyRecordsDisplay"
import { formatHoldDurationSeconds } from "@/lib/tradeTimingDisplay"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { metricStatisticValueClass } from "@/lib/financialPresentation"
import {
  dashV2Card,
  dashV2Label,
  dashV2SectionTitle,
  dashV2SignedPnlClass,
} from "./dashboardV2Styles"

const DashboardEquityCurve = dynamic(
  () => import("@/app/components/dashboard/DashboardEquityCurve"),
  {
    loading: () => (
      <div className="h-[220px] animate-pulse rounded-[var(--tt-radius-md)] bg-[color:var(--tt-surface-nested)]" />
    ),
  }
)

type ExpectancySummary = { expectancy: number } | null

export type DashboardV2HeroPerformanceProps = {
  isPro: boolean
  deferredSectionsReady: boolean
  timeframeLabel: string
  totalTrades: number
  totalPnL: number
  winRate: number
  profitFactor: number | null
  avgRR: number | null
  avgMaxRrReached?: number | null
  expectancyData: ExpectancySummary
  avgWin: number
  avgLoss: number
  bestTrade: number
  biggestLoss: number
  worstDay: number
  periodTradingDayCount: number
  showEquity: boolean
  equityData: EquityChartPoint[]
  equityCurveUsesAccountBalance?: boolean
  showPersonalDrawdownFloor?: boolean
  drawdownLimitLineY?: number | null
  liveAccountValue?: ReactNode
  totalWithdrawalsAmount?: number | null
  holdTimeStats: HoldTimeStats
  maxDrawdown: number
  showDrawdown: boolean
  canConfigureDrawdown?: boolean
  onOpenDrawdownSettings?: () => void
}

function PrimaryMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[var(--tt-radius-md)] bg-[color:var(--tt-surface-nested)] px-2.5 py-2">
      <span className={dashV2Label}>{label}</span>
      <span
        className={`tt-dash-v2-metric-primary ${tone ?? metricStatisticValueClass()}`}
        data-testid={
          label === "Profit factor" ? "dashboard.profit-factor-value" : undefined
        }
      >
        {value}
      </span>
    </div>
  )
}

function DetailMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className="tt-dash-v2-perf-detail-item">
      <span className={dashV2Label}>{label}</span>
      <span
        className={`text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] tabular-nums ${tone ?? "text-[color:var(--tt-text)]"}`}
      >
        {value}
      </span>
    </div>
  )
}

export default function DashboardV2HeroPerformance({
  isPro,
  deferredSectionsReady,
  timeframeLabel,
  totalTrades,
  totalPnL,
  winRate,
  profitFactor,
  avgRR,
  avgMaxRrReached = null,
  expectancyData,
  avgWin,
  avgLoss,
  bestTrade,
  biggestLoss,
  worstDay,
  periodTradingDayCount,
  showEquity,
  equityData,
  equityCurveUsesAccountBalance = false,
  showPersonalDrawdownFloor = false,
  drawdownLimitLineY = null,
  liveAccountValue = null,
  totalWithdrawalsAmount = null,
  holdTimeStats,
  maxDrawdown,
  showDrawdown,
  canConfigureDrawdown,
  onOpenDrawdownSettings,
}: DashboardV2HeroPerformanceProps) {
  const worstDayDisplay = formatDashboardWorstDayDisplay(
    periodTradingDayCount,
    worstDay,
    formatCurrency
  )

  // Profit factor is a ratio statistic, not signed P/L — keep primary metric styling.

  const holdLabel = (seconds: number | null) => {
    if (seconds == null) return "—"
    return formatHoldDurationSeconds(Math.round(seconds)) ?? "—"
  }

  const expectancyTone = expectancyData
    ? dashV2SignedPnlClass(expectancyData.expectancy)
    : ""

  return (
    <div className="tt-dash-v2-hero-grid">
      <section className={`tt-dash-v2-equity-card ${dashV2Card} flex h-full min-h-0 flex-col`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className={dashV2SectionTitle}>Net P&amp;L</p>
            <SignedFinancialText
              value={totalPnL}
              className="tt-v2-metric text-[length:var(--tt-font-kpi,1.375rem)] font-[number:var(--tt-weight-semibold)]"
            />
            <p className={`mt-0.5 ${dashV2Label}`}>{timeframeLabel}</p>
          </div>
          {canConfigureDrawdown && onOpenDrawdownSettings ? (
            <button
              type="button"
              className="tt-dash-v2-btn-ghost shrink-0 px-2.5 text-[length:var(--tt-font-caption)]"
              onClick={onOpenDrawdownSettings}
            >
              Drawdown
            </button>
          ) : null}
        </div>
        {liveAccountValue ? <div className="mt-2 text-sm">{liveAccountValue}</div> : null}
        <div className="tt-dash-v2-equity-plot-wrap mt-2 w-full">
          {showEquity && deferredSectionsReady ? (
            <DashboardEquityCurve
              variant="hero"
              v2HeroEmbed
              data={equityData}
              totalTrades={totalTrades}
              timeframeLabel={timeframeLabel}
              drawdownLimitLineY={drawdownLimitLineY}
              equityCurveUsesAccountBalance={equityCurveUsesAccountBalance}
              showPersonalDrawdownFloor={showPersonalDrawdownFloor}
            />
          ) : showEquity ? (
            <div className="h-[220px] animate-pulse rounded-[var(--tt-radius-md)] bg-[color:var(--tt-surface-nested)]" />
          ) : (
            <p className={dashV2Label}>Equity curve hidden in dashboard settings.</p>
          )}
        </div>
      </section>

      <section className={`tt-dash-v2-perf-card ${dashV2Card} flex h-full min-h-0 flex-col gap-3`}>
        <p className={dashV2SectionTitle}>Performance overview</p>
        <div className="grid grid-cols-2 gap-2">
          <PrimaryMetric label="Win rate" value={`${winRate.toFixed(1)}%`} />
          <PrimaryMetric
            label="Profit factor"
            value={formatProfitFactor(profitFactor)}
          />
          <PrimaryMetric
            label="Expectancy"
            value={
              expectancyData ? formatCurrency(expectancyData.expectancy) : "—"
            }
            tone={expectancyTone}
          />
          <PrimaryMetric label="Avg target R:R" value={formatRR(avgRR)} />
        </div>

        <div className="tt-dash-v2-perf-detail-grid border-t border-[color:var(--tt-border-subtle)] pt-2">
          {isPro ? (
            <>
              <DetailMetric label="Avg win" value={formatCurrency(avgWin)} tone={dashV2SignedPnlClass(avgWin)} />
              <DetailMetric label="Avg loss" value={formatCurrency(avgLoss)} tone={dashV2SignedPnlClass(avgLoss)} />
              <DetailMetric label="Best trade" value={formatCurrency(bestTrade)} tone={dashV2SignedPnlClass(bestTrade)} />
              <DetailMetric label="Biggest loss" value={formatCurrency(biggestLoss)} tone={dashV2SignedPnlClass(biggestLoss)} />
              {showDrawdown ? (
                <DetailMetric
                  label="Max drawdown"
                  value={formatCurrency(maxDrawdown)}
                  tone={dashV2SignedPnlClass(maxDrawdown)}
                />
              ) : null}
              <DetailMetric
                label="Worst day"
                value={worstDayDisplay.displayValue}
                tone={
                  worstDayDisplay.toneValue == null
                    ? undefined
                    : dashboardSignedPnlKpiClass(worstDayDisplay.toneValue)
                }
              />
              <DetailMetric
                label="Payouts"
                value={
                  totalWithdrawalsAmount == null
                    ? "—"
                    : formatCurrency(totalWithdrawalsAmount)
                }
              />
              <DetailMetric label="Trades" value={totalTrades.toLocaleString()} />
              {avgMaxRrReached != null ? (
                <DetailMetric label="Avg max R:R reached" value={formatRR(avgMaxRrReached)} />
              ) : null}
            </>
          ) : (
            <>
              <DetailMetric label="Avg win" value={formatCurrency(avgWin)} tone={dashV2SignedPnlClass(avgWin)} />
              <DetailMetric label="Avg loss" value={formatCurrency(avgLoss)} tone={dashV2SignedPnlClass(avgLoss)} />
              <DetailMetric label="Best trade" value={formatCurrency(bestTrade)} tone={dashV2SignedPnlClass(bestTrade)} />
              <DetailMetric label="Worst trade" value={formatCurrency(biggestLoss)} tone={dashV2SignedPnlClass(biggestLoss)} />
              <DetailMetric
                label="Avg hold"
                value={
                  holdTimeStats.hasDurationData
                    ? holdLabel(holdTimeStats.avgHoldSeconds)
                    : "—"
                }
              />
            </>
          )}
        </div>
      </section>
    </div>
  )
}