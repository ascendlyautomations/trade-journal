"use client"

import type { ReactNode } from "react"
import DashboardEquityCurve, {
  type EquityChartPoint,
} from "@/app/components/dashboard/DashboardEquityCurve"
import type { WeekdayChartPoint } from "@/app/components/dashboard/DashboardWeekdayChart"
import DashboardWeekdayHeatmap from "@/app/components/dashboard/charts/DashboardWeekdayHeatmap"
import DashboardHourTimeline from "@/app/components/dashboard/charts/DashboardHourTimeline"
import type {
  DashboardChartBarPoint,
  WeekdayHeatmapSummary,
} from "@/lib/analytics/dashboardChartBuckets"
import type { TradingHoursSummary } from "@/app/(app)/dashboard/useDashboardAnalytics"
import DashboardAnalytics from "@/app/components/dashboard/DashboardAnalytics"
import DashboardHoldTime from "@/app/components/dashboard/DashboardHoldTime"
import {
  DashboardSessionV2MosaicBody,
  type SessionBuckets,
  type SessionPiePoint,
} from "@/app/components/dashboard/DashboardSessionChart"
import {
  DASHBOARD_SESSION_DISPLAY_ORDER,
  dashboardSessionDisplayName,
  type DashboardSessionBucket,
} from "@/lib/dashboardSessionBuckets"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats"
import type { LongShortPerformance } from "@/lib/dashboardLongShortStats"
import { formatCurrency } from "@/lib/formatCurrency"
import { formatProfitFactor, formatRR } from "@/lib/formatDisplay"
import {
  dashboardSignedPnlTailwindClass,
  dashboardSignedPnlKpiClass,
  formatDashboardWorstDayDisplay,
} from "@/lib/dashboardDailyRecordsDisplay"
import { formatHoldDurationSeconds } from "@/lib/tradeTimingDisplay"

type ExpectancySummary = { expectancy: number } | null
type StreakSummary = {
  currentStreak: number
  currentType: "win" | "loss" | "even" | null
} | null
export type DashboardChartDrilldownHandler = (payload: {
  bucketLabel: string
  futuresWeekdayCalendar?: number
  entryHourET?: number
}) => void

export type DashboardDesktopTerminalProps = {
  /** When `chartsOnly`, skips hero/KPI bands — used by Web V2 chart mosaic. */
  presentation?: "full" | "chartsOnly"
  /** When false with `chartsOnly`, omits Hold Time / Symbol Performance (lower desktop columns). */
  includeTradingBehavior?: boolean
  isPro: boolean
  deferredSectionsReady: boolean
  timeframeLabel: string
  propFirmDetails?: ReactNode
  totalTrades: number
  totalPnL: number
  winRate: number
  winCount: number
  lossCount: number
  profitFactor: number | null
  avgRR: number | null
  avgMaxRrReached?: number | null
  expectancyData: ExpectancySummary
  bestDay: number
  bestTrade: number
  avgWin: number
  avgLoss: number
  biggestLoss: number
  worstDay: number
  periodTradingDayCount: number
  maxDrawdown: number
  showDrawdown: boolean
  bestWinStreak: number
  streakData: StreakSummary
  showEquity: boolean
  equityData: EquityChartPoint[]
  showSessions: boolean
  sessionBuckets: SessionBuckets
  weekdayData: WeekdayChartPoint[]
  weekdayHeatmap: WeekdayHeatmapSummary
  hourData: TradingHoursSummary | null
  onChartDrilldown?: DashboardChartDrilldownHandler
  longShortPerformance: LongShortPerformance
  holdTimeStats: HoldTimeStats
  liveAccountValue?: ReactNode
  drawdownLimitLineY?: number | null
  equityCurveUsesAccountBalance?: boolean
  showPersonalDrawdownFloor?: boolean
  /** All-time total withdrawn (live ledger + prop payouts); null while loading. */
  totalWithdrawalsAmount?: number | null
  /** Web V2 mosaic: trade-count session pie slices. */
  sessionPieData?: SessionPiePoint[]
  symbolPerformanceRows?: Array<{
    ticker: string
    totalTrades: number
    wins: number
    winRate: number
    totalPnL: number
    avgRR: number | null
  }>
  hasAnyTrades?: boolean
}

function pnlClass(value: number) {
  if (value > 0) return "text-[color:var(--tt-positive)]"
  if (value < 0) return "text-[color:var(--tt-negative)]"
  return "text-[color:var(--tt-text)]"
}

function barTone(value: number) {
  if (value > 0) return "tt-dash-bar-pos"
  if (value < 0) return "tt-dash-bar-neg"
  return "tt-dash-bar-flat"
}

function Panel({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-xl border border-white/10 bg-white/10 p-4 ${className}`.trim()}
    >
      {children}
    </section>
  )
}

function SectionTitle({ children }: { children: ReactNode }) {
  return <h2 className="tt-dash-section-title mb-3">{children}</h2>
}

function MetricLine({
  label,
  value,
  valueClassName = "tt-dash-value",
  valueTitle,
}: {
  label: string
  value: ReactNode
  valueClassName?: string
  valueTitle?: string
}) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-white/10 py-2 last:border-b-0">
      <span className="tt-dash-label">{label}</span>
      <span
        className={`text-sm font-semibold tabular-nums ${valueClassName}`}
        title={valueTitle}
      >
        {value}
      </span>
    </div>
  )
}

function KpiCell({
  label,
  value,
  valueClassName = "tt-dash-value",
  valueTitle,
}: {
  label: string
  value: ReactNode
  valueClassName?: string
  valueTitle?: string
}) {
  return (
    <div className="tt-dash-strip-cell">
      <p className="tt-dash-label">{label}</p>
      <p className={valueClassName} title={valueTitle}>
        {value}
      </p>
    </div>
  )
}

function HBar({
  label,
  detail,
  amount,
  max,
  valueLabel,
  neutral = false,
}: {
  label: string
  detail?: string
  amount: number
  max: number
  valueLabel: string
  neutral?: boolean
}) {
  const width =
    amount === 0 || max <= 0 ? 0 : Math.max(6, (Math.abs(amount) / max) * 100)
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-3">
      <div className="min-w-0">
        <p className="tt-dash-label truncate text-xs font-medium">{label}</p>
        {detail ? <p className="tt-dash-label truncate text-[11px] opacity-80">{detail}</p> : null}
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-black/20">
        <div
          className={`h-full rounded-full ${neutral ? "tt-dash-bar-flat" : barTone(amount)}`}
          style={{ width: `${Math.min(100, width)}%` }}
        />
      </div>
      <span
        className={`text-sm font-semibold tabular-nums ${neutral ? "text-[color:var(--tt-text)]" : pnlClass(amount)}`}
      >
        {valueLabel}
      </span>
    </div>
  )
}

function formatHour(hour: number, compact = false) {
  const suffix = hour >= 12 ? (compact ? "p" : "PM") : compact ? "a" : "AM"
  const hour12 = hour % 12 || 12
  return compact ? `${hour12}${suffix}` : `${hour12} ${suffix}`
}

function sessionLabel(name: DashboardSessionBucket) {
  return dashboardSessionDisplayName(name)
}

function holdLabel(seconds: number | null) {
  if (seconds == null) return "—"
  return formatHoldDurationSeconds(Math.round(seconds)) ?? "—"
}

function WinLossRing({
  winRate,
  winCount,
  lossCount,
}: {
  winRate: number
  winCount: number
  lossCount: number
}) {
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const clamped = Math.max(0, Math.min(100, winRate))
  const winArc = (clamped / 100) * circumference

  return (
    <div className="flex items-center gap-4">
      <div className="relative h-[120px] w-[120px] shrink-0">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90">
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            className="tt-dash-ring-track"
            stroke="currentColor"
            strokeWidth="10"
          />
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="none"
            className="tt-dash-ring-win"
            stroke="currentColor"
            strokeWidth="10"
            strokeLinecap="butt"
            strokeDasharray={`${winArc} ${circumference}`}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="tt-dash-value text-xl tabular-nums">
            {winRate.toFixed(0)}%
          </span>
          <span className="tt-dash-label text-[10px] uppercase tracking-wide">
            Win rate
          </span>
        </div>
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="flex items-center justify-between text-sm">
          <span className="text-gray-300">Wins</span>
          <span className="font-semibold tabular-nums text-[color:var(--tt-positive)]">{winCount}</span>
        </p>
        <p className="flex items-center justify-between text-sm">
          <span className="text-gray-300">Losses</span>
          <span className="font-semibold tabular-nums text-[color:var(--tt-negative)]">{lossCount}</span>
        </p>
      </div>
    </div>
  )
}

export default function DashboardDesktopTerminal({
  presentation = "full",
  isPro,
  deferredSectionsReady,
  timeframeLabel,
  propFirmDetails = null,
  totalTrades,
  totalPnL,
  winRate,
  winCount,
  lossCount,
  profitFactor,
  avgRR,
  avgMaxRrReached = null,
  expectancyData,
  bestDay,
  bestTrade,
  avgWin,
  avgLoss,
  biggestLoss,
  worstDay,
  periodTradingDayCount,
  maxDrawdown,
  showDrawdown,
  bestWinStreak,
  streakData,
  showEquity,
  equityData,
  showSessions,
  sessionBuckets,
  weekdayData,
  weekdayHeatmap,
  hourData,
  onChartDrilldown,
  longShortPerformance,
  holdTimeStats,
  liveAccountValue = null,
  drawdownLimitLineY = null,
  equityCurveUsesAccountBalance = false,
  showPersonalDrawdownFloor = false,
  totalWithdrawalsAmount = null,
  sessionPieData = [],
  symbolPerformanceRows = [],
  hasAnyTrades = false,
  includeTradingBehavior = true,
}: DashboardDesktopTerminalProps) {
  const v2ChartsMosaic = presentation === "chartsOnly"
  const worstDayDisplay = formatDashboardWorstDayDisplay(
    periodTradingDayCount,
    worstDay,
    formatCurrency
  )

  const sessionMax = Math.max(
    1,
    ...DASHBOARD_SESSION_DISPLAY_ORDER.map((name) =>
      Math.abs(sessionBuckets[name]?.totalPnL ?? 0)
    )
  )
  const longPnL = longShortPerformance.long?.totalPnL ?? 0
  const shortPnL = longShortPerformance.short?.totalPnL ?? 0
  const sideMax = Math.max(1, Math.abs(longPnL), Math.abs(shortPnL))
  const avgMax = Math.max(1, Math.abs(avgWin), Math.abs(avgLoss))
  const handleWeekdaySelect = (point: DashboardChartBarPoint) => {
    if (!onChartDrilldown || point.tradeCount === 0) return
    onChartDrilldown({
      bucketLabel: point.label,
      futuresWeekdayCalendar: point.calendarWeekday,
    })
  }

  const handleHourSelect = (point: DashboardChartBarPoint) => {
    if (!onChartDrilldown || point.tradeCount === 0 || point.hourET == null) return
    onChartDrilldown({
      bucketLabel: formatHour(point.hourET),
      entryHourET: point.hourET,
    })
  }

  const holdRows = [
    { label: "Average", seconds: holdTimeStats.avgHoldSeconds },
    { label: "Winners", seconds: holdTimeStats.winningAvgHoldSeconds },
    { label: "Losers", seconds: holdTimeStats.losingAvgHoldSeconds },
  ]
  const holdMax = Math.max(
    1,
    ...holdRows.map((row) => row.seconds ?? 0)
  )

  const chartsBlock = (
    <>
      {!isPro ? (
        <div>
          <SectionTitle>Trading Insights</SectionTitle>
          <div className="tt-dash-2">
            <Panel>
              <p className="tt-dash-section-title mb-3">Long vs. Short Performance</p>
              <div className="space-y-4">
                <HBar
                  label="Long"
                  detail={
                    longShortPerformance.long
                      ? `${longShortPerformance.long.winRate.toFixed(0)}% win`
                      : "No trades"
                  }
                  amount={longPnL}
                  max={sideMax}
                  valueLabel={
                    longShortPerformance.long ? formatCurrency(longPnL) : "—"
                  }
                />
                <HBar
                  label="Short"
                  detail={
                    longShortPerformance.short
                      ? `${longShortPerformance.short.winRate.toFixed(0)}% win`
                      : "No trades"
                  }
                  amount={shortPnL}
                  max={sideMax}
                  valueLabel={
                    longShortPerformance.short ? formatCurrency(shortPnL) : "—"
                  }
                />
              </div>
            </Panel>
            <Panel>
              <p className="tt-dash-section-title mb-3">Trading Session Performance</p>
              {showSessions ? (
                v2ChartsMosaic ? (
                  <DashboardSessionV2MosaicBody
                    sessionPieData={sessionPieData}
                    sessionBuckets={sessionBuckets}
                  />
                ) : (
                  <div className="space-y-3">
                    {DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => {
                      const stats = sessionBuckets[name]
                      const pnl = stats?.totalPnL ?? 0
                      return (
                        <HBar
                          key={name}
                          label={sessionLabel(name)}
                          detail={
                            stats?.totalTrades
                              ? `${stats.totalTrades} trades`
                              : "No trades"
                          }
                          amount={pnl}
                          max={sessionMax}
                          valueLabel={stats ? formatCurrency(pnl) : "—"}
                        />
                      )
                    })}
                  </div>
                )
              ) : (
                <p className="text-sm text-gray-400">
                  Session breakdown is hidden in dashboard settings.
                </p>
              )}
            </Panel>
          </div>
        </div>
      ) : null}

      <div>
        <SectionTitle>Weekdays</SectionTitle>
        <Panel>
          <p className="tt-dash-section-title mb-3">Performance by Weekday</p>
          <DashboardWeekdayHeatmap
            points={weekdayHeatmap.points}
            hasActivity={weekdayHeatmap.hasActivity}
            bestLabel={weekdayHeatmap.bestLabel}
            worstLabel={weekdayHeatmap.worstLabel}
            showInlineValues
            onSelectBar={onChartDrilldown ? handleWeekdaySelect : undefined}
          />
        </Panel>
      </div>

      {isPro ? (
        <>
          <div>
            <SectionTitle>Performance Breakdown</SectionTitle>
            <div className="tt-dash-3 tt-dash-v2-performance-breakdown">
              <Panel className="tt-dash-v2-performance-breakdown-panel">
                <p className="tt-dash-section-title mb-3">Win / Loss</p>
                <div className="tt-dash-v2-breakdown-body">
                  <WinLossRing
                    winRate={winRate}
                    winCount={winCount}
                    lossCount={lossCount}
                  />
                </div>
              </Panel>
              <Panel className="tt-dash-v2-performance-breakdown-panel">
                <p className="tt-dash-section-title mb-3">Long / Short</p>
                <div className="tt-dash-v2-breakdown-body">
                  <div className="w-full space-y-4">
                    <HBar
                      label="Long"
                      detail={
                        longShortPerformance.long
                          ? `${longShortPerformance.long.winRate.toFixed(0)}% win`
                          : "No trades"
                      }
                      amount={longPnL}
                      max={sideMax}
                      valueLabel={
                        longShortPerformance.long ? formatCurrency(longPnL) : "—"
                      }
                    />
                    <HBar
                      label="Short"
                      detail={
                        longShortPerformance.short
                          ? `${longShortPerformance.short.winRate.toFixed(0)}% win`
                          : "No trades"
                      }
                      amount={shortPnL}
                      max={sideMax}
                      valueLabel={
                        longShortPerformance.short ? formatCurrency(shortPnL) : "—"
                      }
                    />
                  </div>
                </div>
              </Panel>
              <Panel className="tt-dash-v2-performance-breakdown-panel">
                <p className="tt-dash-section-title mb-3">Average Win / Loss</p>
                <div className="tt-dash-v2-breakdown-body">
                  <div className="w-full space-y-4">
                    <HBar
                      label="Avg Win"
                      amount={avgWin}
                      max={avgMax}
                      valueLabel={formatCurrency(avgWin)}
                    />
                    <HBar
                      label="Avg Loss"
                      amount={avgLoss}
                      max={avgMax}
                      valueLabel={formatCurrency(avgLoss)}
                    />
                  </div>
                </div>
              </Panel>
            </div>
          </div>

          <div>
            <SectionTitle>
              {v2ChartsMosaic ? "Session & hour performance" : "When You Perform Best"}
            </SectionTitle>
            {v2ChartsMosaic ? (
              <div className="tt-dash-v2-mosaic-masonry tt-dash-v2-session-hour-mosaic">
                <div className="tt-dash-v2-mosaic-masonry-column">
                  {showSessions ? (
                    <Panel className="tt-dash-v2-session-panel">
                      <p className="tt-dash-section-title mb-2 shrink-0 text-[length:var(--tt-font-body)]">
                        Performance by Session
                      </p>
                      <div className="tt-dash-v2-session-hour-panel-body">
                        <DashboardSessionV2MosaicBody
                          sessionPieData={sessionPieData}
                          sessionBuckets={sessionBuckets}
                        />
                      </div>
                    </Panel>
                  ) : null}
                </div>
                <div className="tt-dash-v2-mosaic-masonry-column">
                  <Panel className="tt-dash-v2-hour-panel">
                    <p className="tt-dash-section-title mb-2 shrink-0 text-[length:var(--tt-font-body)]">
                      Performance by Hour
                    </p>
                    <div className="tt-dash-v2-session-hour-panel-body">
                      {hourData ? (
                        <DashboardHourTimeline
                          summary={hourData}
                          onSelectBar={onChartDrilldown ? handleHourSelect : undefined}
                          layout="v2-mosaic"
                        />
                      ) : null}
                    </div>
                  </Panel>
                </div>
              </div>
            ) : (
              <div className="tt-dash-2">
                {showSessions ? (
                  <Panel className="tt-dash-span-2">
                    <p className="tt-dash-section-title mb-2 text-[length:var(--tt-font-body)]">
                      Performance by Session
                    </p>
                    <div className="space-y-3">
                      {DASHBOARD_SESSION_DISPLAY_ORDER.map((name) => {
                        const stats = sessionBuckets[name]
                        const pnl = stats?.totalPnL ?? 0
                        return (
                          <HBar
                            key={name}
                            label={sessionLabel(name)}
                            detail={
                              stats?.totalTrades
                                ? `${stats.totalTrades} trades`
                                : "No trades"
                            }
                            amount={pnl}
                            max={sessionMax}
                            valueLabel={stats ? formatCurrency(pnl) : "—"}
                          />
                        )
                      })}
                    </div>
                  </Panel>
                ) : null}
              </div>
            )}
            {!v2ChartsMosaic ? (
              <div>
                <SectionTitle>Trading Hours</SectionTitle>
                <div className="tt-dash-2">
                  <Panel className="tt-dash-span-2">
                    <p className="tt-dash-section-title mb-2">Performance by Hour</p>
                    {hourData ? (
                      <DashboardHourTimeline
                        summary={hourData}
                        onSelectBar={onChartDrilldown ? handleHourSelect : undefined}
                      />
                    ) : null}
                  </Panel>
                </div>
              </div>
            ) : null}
          </div>

          {includeTradingBehavior ? (
          <div>
            <SectionTitle>Trading Behavior</SectionTitle>
            {v2ChartsMosaic ? (
              <div className="tt-dash-v2-mosaic-masonry">
                <div className="tt-dash-v2-mosaic-masonry-column">
                  <Panel>
                    <p className="tt-dash-section-title mb-3 text-[length:var(--tt-font-body)]">
                      Hold Time
                    </p>
                    <DashboardHoldTime
                      stats={holdTimeStats}
                      totalTrades={totalTrades}
                      embedded
                    />
                  </Panel>
                </div>
                <div className="tt-dash-v2-mosaic-masonry-column">
                  <Panel className="overflow-x-auto">
                    <p className="tt-dash-section-title mb-3 text-[length:var(--tt-font-body)]">
                      Symbol Performance
                    </p>
                    <DashboardAnalytics
                      symbolPerformanceRows={symbolPerformanceRows}
                      hasAnyTrades={hasAnyTrades}
                      deferredSectionsReady={deferredSectionsReady}
                      weekdayData={weekdayData}
                      longShortPerformance={longShortPerformance}
                      holdTimeStats={holdTimeStats}
                      totalTrades={totalTrades}
                      sections="symbol"
                      embedded
                    />
                  </Panel>
                </div>
              </div>
            ) : (
              <div className="tt-dash-2">
                <Panel className="tt-dash-span-2">
                  <p className="tt-dash-section-title mb-3 text-[length:var(--tt-font-body)]">
                    Hold Time
                  </p>
                  {holdTimeStats.hasDurationData ? (
                    <div className="space-y-3">
                      {holdRows.map((row) => (
                        <HBar
                          key={row.label}
                          label={row.label}
                          amount={row.seconds ?? 0}
                          max={holdMax}
                          valueLabel={holdLabel(row.seconds)}
                          neutral
                        />
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">
                      Hold time appears once trades include a duration.
                    </p>
                  )}
                </Panel>
              </div>
            )}
          </div>
          ) : null}
        </>
      ) : null}
    </>
  )

  if (presentation === "chartsOnly") {
    return <div className="tt-dash-v2-charts-mosaic-inner">{chartsBlock}</div>
  }

  return (
    <div className="tt-dash-desktop-v1">
      {propFirmDetails}

      <div className="tt-dash-hero">
        <Panel className="flex flex-col">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[color:var(--tt-text-secondary)]">
            Performance
          </p>
          <p className={`mt-2 text-4xl font-semibold tabular-nums tracking-tight ${pnlClass(totalPnL)}`}>
            {formatCurrency(totalPnL)}
          </p>
          <p className="mt-1 text-xs text-gray-400">Net P&amp;L · {timeframeLabel}</p>

          {liveAccountValue}

          <div className="mt-4">
            <MetricLine label="Win Rate" value={`${winRate.toFixed(1)}%`} />
            <MetricLine
              label="Profit Factor"
              value={formatProfitFactor(profitFactor)}
              valueClassName={
                profitFactor == null
                  ? "tt-dash-value"
                  : profitFactor >= 1
                    ? "text-[color:var(--tt-positive)]"
                    : profitFactor > 0
                      ? "text-[color:var(--tt-negative)]"
                      : "tt-dash-value"
              }
            />
            <MetricLine label="Avg RR" value={formatRR(avgRR)} />
            <MetricLine
              label="Avg Max R:R Reached"
              value={formatRR(avgMaxRrReached)}
            />
            <MetricLine label="Trades" value={totalTrades.toLocaleString()} />
          </div>

          <div className="border-t border-white/10">
            {isPro ? (
              <>
                <MetricLine
                  label="Best Day"
                  value={formatCurrency(bestDay)}
                  valueClassName={dashboardSignedPnlTailwindClass(bestDay)}
                />
                {showDrawdown ? (
                  <MetricLine
                    label="Max Drawdown"
                    value={formatCurrency(maxDrawdown)}
                    valueClassName="text-[color:var(--tt-negative)]"
                  />
                ) : null}
                <MetricLine
                  label="Largest Win"
                  value={formatCurrency(bestTrade)}
                  valueClassName={pnlClass(bestTrade)}
                />
                <MetricLine
                  label="Withdrawals"
                  value={
                    totalWithdrawalsAmount == null
                      ? "—"
                      : formatCurrency(totalWithdrawalsAmount)
                  }
                  valueTitle="Total withdrawn (all accounts)"
                />
              </>
            ) : (
              <>
                <MetricLine
                  label="Average Winning Trade"
                  value={formatCurrency(avgWin)}
                  valueClassName={avgWin > 0 ? "text-[color:var(--tt-positive)]" : "tt-dash-value"}
                />
                <MetricLine
                  label="Average Losing Trade"
                  value={formatCurrency(avgLoss)}
                  valueClassName={avgLoss < 0 ? "text-[color:var(--tt-negative)]" : "tt-dash-value"}
                />
                <MetricLine
                  label="Best Trade"
                  value={formatCurrency(bestTrade)}
                  valueClassName={pnlClass(bestTrade)}
                />
                <MetricLine
                  label="Worst Trade"
                  value={formatCurrency(biggestLoss)}
                  valueClassName={pnlClass(biggestLoss)}
                />
                <MetricLine
                  label="Current Win/Loss Streak"
                  value={
                    streakData
                      ? `${streakData.currentStreak} ${streakData.currentType ?? ""}`.trim() ||
                        "—"
                      : "—"
                  }
                  valueClassName={
                    streakData?.currentType === "win"
                      ? "text-[color:var(--tt-positive)]"
                      : streakData?.currentType === "loss"
                        ? "text-[color:var(--tt-negative)]"
                        : "tt-dash-value"
                  }
                />
                <MetricLine
                  label="Average Hold Time"
                  value={
                    holdTimeStats.hasDurationData
                      ? holdLabel(holdTimeStats.avgHoldSeconds)
                      : "—"
                  }
                />
              </>
            )}
          </div>

        </Panel>

        <Panel className="tt-dash-hero-equity min-h-0 min-w-0">
          {showEquity && deferredSectionsReady ? (
            <DashboardEquityCurve
              variant="hero"
              data={equityData}
              totalTrades={totalTrades}
              timeframeLabel={timeframeLabel}
              drawdownLimitLineY={drawdownLimitLineY}
              equityCurveUsesAccountBalance={equityCurveUsesAccountBalance}
              showPersonalDrawdownFloor={showPersonalDrawdownFloor}
            />
          ) : showEquity ? (
            <div className="tt-dash-equity-plot tt-dash-equity-plot--hero animate-pulse rounded-lg bg-black/20" />
          ) : (
            <p className="text-sm text-gray-400">Equity curve is hidden in dashboard settings.</p>
          )}
        </Panel>
      </div>

      {isPro ? (
        <div className="tt-dash-strip tt-dash-kpi">
          <KpiCell
            label="Expectancy"
            value={
              expectancyData ? formatCurrency(expectancyData.expectancy) : "—"
            }
            valueClassName={
              expectancyData
                ? `${pnlClass(expectancyData.expectancy)} text-lg font-semibold tabular-nums`
                : "tt-dash-value"
            }
          />
          <KpiCell
            label="Avg Win"
            value={formatCurrency(avgWin)}
            valueClassName="text-lg font-semibold tabular-nums text-[color:var(--tt-positive)]"
          />
          <KpiCell
            label="Avg Loss"
            value={formatCurrency(avgLoss)}
            valueClassName="text-lg font-semibold tabular-nums text-[color:var(--tt-negative)]"
          />
          <KpiCell
            label="Avg Hold"
            value={holdLabel(holdTimeStats.avgHoldSeconds)}
          />
          <KpiCell
            label="Worst Trade"
            value={formatCurrency(biggestLoss)}
            valueClassName="text-lg font-semibold tabular-nums text-[color:var(--tt-negative)]"
          />
          <KpiCell
            label="Worst Day"
            value={worstDayDisplay.displayValue}
            valueClassName={
              worstDayDisplay.toneValue == null
                ? "text-lg font-semibold tabular-nums tt-dash-value"
                : dashboardSignedPnlKpiClass(worstDayDisplay.toneValue)
            }
            valueTitle={worstDayDisplay.valueTitle}
          />
          {streakData ? (
            <KpiCell
              label="Streak"
              value={`${streakData.currentStreak} ${streakData.currentType ?? ""}`.trim()}
              valueClassName={
                streakData.currentType === "win"
                  ? "text-lg font-semibold tabular-nums text-[color:var(--tt-positive)]"
                  : streakData.currentType === "loss"
                    ? "text-lg font-semibold tabular-nums text-[color:var(--tt-negative)]"
                    : "tt-dash-value"
              }
            />
          ) : null}
        </div>
      ) : null}

      {chartsBlock}
    </div>
  )
}
