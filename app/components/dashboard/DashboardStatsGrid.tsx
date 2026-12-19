"use client"

import type { ReactNode } from "react"
import { dashboardMobileNestedLabelClass } from "@/app/components/dashboard/dashboardInsightStyles"
import {
  DASHBOARD_MOBILE_CARD_PAD_CLASS,
  DASHBOARD_MOBILE_STAT_PAD_CLASS,
} from "@/app/components/dashboard/dashboardMobileUi"
import MobileWebDashboardHero from "@/app/components/mobile/dashboard/MobileWebDashboardHero"
import MobileWebDashboardMetricStrip from "@/app/components/mobile/dashboard/MobileWebDashboardMetricStrip"
import { formatCurrency } from "@/lib/formatCurrency"
import {
  dashboardSignedPnlPositiveFlag,
  formatDashboardWorstDayDisplay,
} from "@/lib/dashboardDailyRecordsDisplay"
import { formatProfitFactor, formatRR } from "@/lib/formatDisplay"
import {
  buildMobileWebDashboardMetricChips,
  mobileWebDashboardHeroTitle,
} from "@/lib/mobileWebDashboard"
import type { TradingHoursSummary } from "@/app/(app)/dashboard/useDashboardAnalytics"
import { signedPnlTextClass } from "@/lib/financialPresentation"

function formatNumber(value: number) {
  if (value === null || value === undefined) return "-"
  return value.toLocaleString()
}

function formatMoney(v: number) {
  const abs = Math.abs(v)
  const formatted = abs.toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
  return v < 0 ? `-$${formatted}` : `$${formatted}`
}

/** 0 → 12 AM, 13 → 1 PM (12-hour clock labels). */
function formatHour(h: number) {
  const suffix = h >= 12 ? "PM" : "AM"
  const hour12 = h % 12 || 12
  return `${hour12} ${suffix}`
}

function HourHighlightLine({
  label,
  hour,
  amount,
}: {
  label: string
  hour: number
  amount: number
}) {
  const amountText = formatCurrency(amount)
  return (
    <p className="text-xs lg:text-sm">
      <span className="text-[color:var(--tt-text-secondary)]">{`${label}: ${formatHour(hour)} · `}</span>
      <span className={`font-medium tabular-nums ${signedPnlTextClass(amount)}`}>
        {amountText}
      </span>
    </p>
  )
}

type ExpectancySummary = {
  expectancy: number
}

type StreakSummary = {
  currentStreak: number
  currentType: "win" | "loss" | "even" | null
  maxWinStreak: number
  maxLossStreak: number
}

export type DashboardStatsGridProps = {
  isPro?: boolean
  totalTrades: number
  winRate: number
  avgRR: number | null
  avgMaxRrReached?: number | null
  totalPnL: number
  profitFactor?: number | null
  avgWin: number
  bestTrade: number
  avgLoss: number
  biggestLoss: number
  bestDay: number
  worstDay: number
  periodTradingDayCount: number
  showEquity: boolean
  mobileEquitySlot: ReactNode
  /** @deprecated Phone weekday lives in the one-scroll charts; ignored here. */
  mobileWeekdayPnlSlot?: ReactNode
  expectancyData: ExpectancySummary | null
  streakData: StreakSummary | null
  hourData: TradingHoursSummary | null
  showSessions: boolean
  /** @deprecated Phone sessions live in the one-scroll charts; ignored here. */
  mobileSessionsSlot?: ReactNode
  maxDrawdownSlot?: ReactNode
  /** Longest consecutive winning streak (from streakData.maxWinStreak). */
  bestWinStreak: number
  liveAccountValue?: ReactNode
  timeframeLabel?: string
  heroDisplayValue?: number | null
  equityCurveUsesAccountBalance?: boolean
}

function Stat({
  title,
  value,
  positive,
  subtitle,
  className = "",
  valueTitle,
}: {
  title: string
  value: string | number
  positive?: boolean
  subtitle?: ReactNode
  className?: string
  valueTitle?: string
}) {
  let color = "tt-dash-value"
  if (positive === true) color = "tt-dash-value tt-dash-value-pos"
  if (positive === false) color = "tt-dash-value tt-dash-value-neg"
  const displayValue =
    typeof value === "number"
      ? value.toLocaleString(undefined, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })
      : String(value ?? "")

  return (
    <div
      className={`tt-dash-chip flex h-full min-h-[44px] w-full flex-col items-center justify-center gap-0 p-2.5 text-center ${DASHBOARD_MOBILE_STAT_PAD_CLASS} max-lg:items-start max-lg:px-3 max-lg:text-left lg:min-h-[72px] lg:gap-0 lg:p-3 ${className}`.trim()}
    >
      <p className="tt-dash-label max-lg:mb-0 max-lg:whitespace-nowrap max-lg:text-left max-lg:leading-none">
        {title}
      </p>
      <div className="w-full text-center max-lg:text-left max-lg:leading-none">
        <span
          className={`block text-center text-sm font-semibold leading-tight whitespace-nowrap max-lg:text-left lg:text-base ${color}`}
          title={valueTitle}
        >
          {displayValue}
        </span>
        {subtitle ? (
          <p className="mt-0.5 text-[10px] leading-tight text-gray-200 max-lg:mt-0 lg:text-xs lg:text-gray-400">
            {subtitle}
          </p>
        ) : null}
      </div>
    </div>
  )
}

function StripStat({
  title,
  value,
  positive,
}: {
  title: string
  value: string | number
  positive?: boolean
}) {
  let color = "tt-dash-value"
  if (positive === true) color = "tt-dash-value tt-dash-value-pos"
  if (positive === false) color = "tt-dash-value tt-dash-value-neg"
  const displayValue =
    typeof value === "number"
      ? value.toLocaleString(undefined, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 2,
        })
      : String(value ?? "")

  return (
    <div className="tt-dash-strip-cell">
      <p className="tt-dash-label">{title}</p>
      <p className={color}>{displayValue}</p>
    </div>
  )
}

function bestWinStreakSubtitle(count: number) {
  return count === 1 ? "Winning Trade" : "Winning Trades"
}

function streakStatusLabel(type: StreakSummary["currentType"]) {
  if (type === "win") return "Win"
  if (type === "loss") return "Loss"
  if (type === "even") return "Even"
  return "—"
}

function streakTypeAccentClass(
  type: StreakSummary["currentType"]
): string {
  if (type === "win") return "text-[color:var(--tt-positive)]"
  if (type === "loss") return "text-[color:var(--tt-negative)]"
  return "text-gray-400"
}

function DashboardBestDayStat({ bestDay }: { bestDay: number }) {
  return (
    <Stat
      title="Best Day"
      value={formatCurrency(bestDay)}
      positive={dashboardSignedPnlPositiveFlag(bestDay)}
    />
  )
}

function DashboardWorstDayStat({
  worstDay,
  periodTradingDayCount,
}: {
  worstDay: number
  periodTradingDayCount: number
}) {
  const worst = formatDashboardWorstDayDisplay(
    periodTradingDayCount,
    worstDay,
    formatCurrency
  )
  return (
    <Stat
      title="Worst Day"
      value={worst.displayValue}
      positive={
        worst.toneValue == null
          ? undefined
          : dashboardSignedPnlPositiveFlag(worst.toneValue)
      }
      valueTitle={worst.valueTitle}
    />
  )
}

function ExpectancyStat({
  expectancyData,
  className,
  /** Mobile top metrics: omit empty-state subtitle so row height stays compact. */
  dense = false,
}: {
  expectancyData: ExpectancySummary | null
  className?: string
  dense?: boolean
}) {
  if (!expectancyData) {
    return (
      <Stat
        title="Expectancy"
        value="—"
        subtitle={
          dense ? undefined : "Add more trades to unlock this metric."
        }
        className={className}
      />
    )
  }

  return (
    <Stat
      title="Expectancy"
      value={formatMoney(expectancyData.expectancy)}
      positive={dashboardSignedPnlPositiveFlag(expectancyData.expectancy)}
      className={className}
    />
  )
}

export function DashboardRecordsStatsGrid({
  avgWin,
  bestTrade,
  avgLoss,
  biggestLoss,
  bestDay,
  worstDay,
  periodTradingDayCount,
}: Pick<
  DashboardStatsGridProps,
  | "avgWin"
  | "bestTrade"
  | "avgLoss"
  | "biggestLoss"
  | "bestDay"
  | "worstDay"
  | "periodTradingDayCount"
>) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Stat
        title="Avg Win"
        value={formatCurrency(avgWin)}
        positive={dashboardSignedPnlPositiveFlag(avgWin)}
      />
      <Stat
        title="Best Trade"
        value={formatCurrency(bestTrade)}
        positive={dashboardSignedPnlPositiveFlag(bestTrade)}
      />
      <Stat
        title="Avg Loss"
        value={formatCurrency(avgLoss)}
        positive={dashboardSignedPnlPositiveFlag(avgLoss)}
      />
      <Stat
        title="Big Loss"
        value={formatCurrency(biggestLoss)}
        positive={dashboardSignedPnlPositiveFlag(biggestLoss)}
      />
      <DashboardBestDayStat bestDay={bestDay} />
      <DashboardWorstDayStat
        worstDay={worstDay}
        periodTradingDayCount={periodTradingDayCount}
      />
    </div>
  )
}

export function DashboardStreaksCard({
  streakData,
  bestWinStreak,
}: {
  streakData: StreakSummary | null
  bestWinStreak?: number
}) {
  const resolvedBest =
    bestWinStreak ?? streakData?.maxWinStreak ?? 0

  return (
    <div
      className={`tt-dash-chip p-2.5 lg:p-4 ${DASHBOARD_MOBILE_CARD_PAD_CLASS}`}
    >
      <h3 className="tt-dash-section-title mb-2">Streaks</h3>

      {streakData ? (
        <>
          {/* Mobile: single 4-column row — equal cards, Recent Trades surface */}
          <div className="grid grid-cols-4 gap-2 lg:hidden">
            <MobileStreakRecentStat
              title="Best Win"
              value={formatNumber(resolvedBest)}
            />
            <MobileStreakRecentStat
              title="Current"
              value={formatNumber(streakData.currentStreak)}
              subtitle={
                <span className={streakTypeAccentClass(streakData.currentType)}>
                  {streakStatusLabel(streakData.currentType)}
                </span>
              }
            />
            <MobileStreakRecentStat
              title="Max Wins"
              value={formatNumber(streakData.maxWinStreak)}
            />
            <MobileStreakRecentStat
              title="Max Losses"
              value={formatNumber(streakData.maxLossStreak)}
            />
          </div>

          {/* Desktop: unchanged */}
          <p className="hidden text-xs font-semibold text-white lg:block lg:text-lg">
            Current: {streakData.currentStreak}{" "}
            <span className={streakTypeAccentClass(streakData.currentType)}>
              {streakData.currentType}
            </span>
          </p>

          <div className="mt-2 hidden gap-4 text-xs text-gray-400 lg:flex">
            <p>Max Wins: {streakData.maxWinStreak}</p>
            <p>Max Losses: {streakData.maxLossStreak}</p>
          </div>
        </>
      ) : (
        <p className="text-[11px] text-gray-300 lg:text-sm lg:text-gray-400">
          Upload your first trade to see streak insights.
        </p>
      )}
    </div>
  )
}

/**
 * Mobile streak cell — identical surface to Recent Trades trade rows:
 * `rounded-lg border border-white/10 bg-white/5 p-2.5 text-xs`
 */
function MobileStreakRecentStat({
  title,
  value,
  subtitle,
}: {
  title: string
  value: ReactNode
  subtitle?: ReactNode
}) {
  return (
    <div className="tt-dash-chip flex h-full min-h-0 flex-col items-center justify-center p-2.5 text-center text-xs">
      <p className={`leading-tight ${dashboardMobileNestedLabelClass}`}>
        {title}
      </p>
      <p className="mt-0.5 text-sm font-semibold tabular-nums leading-tight text-white">
        {value}
      </p>
      {subtitle ? (
        <p className="mt-0.5 text-[10px] leading-tight text-gray-200">
          {subtitle}
        </p>
      ) : (
        /* Reserve subtitle line so all four cards share equal height */
        <p className="mt-0.5 text-[10px] leading-tight opacity-0" aria-hidden>
          —
        </p>
      )}
    </div>
  )
}

export function DashboardTradingHoursCard({
  hourData,
}: {
  hourData: TradingHoursSummary | null
}) {
  return (
    <div
      className={`tt-dash-chip p-2.5 max-lg:px-2 max-lg:pb-1.5 max-lg:pt-1.5 lg:p-4 ${DASHBOARD_MOBILE_CARD_PAD_CLASS}`}
    >
      <h3 className="tt-dash-section-title mb-2 max-lg:mb-1">Trading Hours</h3>

      {hourData === null ? (
        <p className="text-[11px] text-gray-200 lg:text-sm lg:text-gray-400">
          Complete more trades to view trading hour insights.
        </p>
      ) : !hourData.hasHourActivity ? (
        <p className="text-xs text-gray-200 lg:text-sm lg:text-gray-400">
          Add entry/exit times to unlock trading hour insights
        </p>
      ) : (
        <div className="max-lg:space-y-0.5">
          {hourData.bestHour != null ? (
            <HourHighlightLine
              label="Best Hour"
              hour={hourData.bestHour}
              amount={hourData.hourlyMap[hourData.bestHour]}
            />
          ) : null}
          {hourData.worstHour != null ? (
            <HourHighlightLine
              label="Worst Hour"
              hour={hourData.worstHour}
              amount={hourData.hourlyMap[hourData.worstHour]}
            />
          ) : null}
        </div>
      )}
    </div>
  )
}

function FreeDashboardKpis({
  totalTrades,
  winRate,
  avgRR,
  avgMaxRrReached = null,
  totalPnL,
  profitFactor = 0,
  bestWinStreak,
  showEquity,
  mobileEquitySlot,
}: Pick<
  DashboardStatsGridProps,
  | "totalTrades"
  | "winRate"
  | "avgRR"
  | "avgMaxRrReached"
  | "totalPnL"
  | "profitFactor"
  | "bestWinStreak"
  | "showEquity"
  | "mobileEquitySlot"
>) {
  return (
    <div className="flex flex-col gap-2 lg:space-y-3">
      <div className="tt-dash-strip tt-dash-hide-desktop-v1 flex">
        <StripStat
          title="Net P/L"
          value={formatCurrency(totalPnL)}
          positive={dashboardSignedPnlPositiveFlag(totalPnL)}
        />
        <StripStat title="Win Rate" value={`${winRate.toFixed(1)}%`} />
        <StripStat title="Trades" value={formatNumber(totalTrades)} />
        <StripStat title="Avg RR" value={formatRR(avgRR)} />
        <StripStat
          title="Avg Max R"
          value={formatRR(avgMaxRrReached)}
        />
        <StripStat
          title="Profit Factor"
          value={formatProfitFactor(profitFactor)}
          positive={
            profitFactor == null
              ? undefined
              : profitFactor >= 1
                ? true
                : profitFactor > 0
                  ? false
                  : undefined
          }
        />
      </div>
      <Stat
        title="Best Win Streak"
        value={bestWinStreak}
        subtitle={bestWinStreakSubtitle(bestWinStreak)}
        className="tt-dash-hide-desktop-v1 max-lg:hidden"
      />
      {showEquity ? <div className="lg:hidden">{mobileEquitySlot}</div> : null}
    </div>
  )
}

export default function DashboardStatsGrid({
  isPro = true,
  totalTrades,
  winRate,
  avgRR,
  avgMaxRrReached = null,
  totalPnL,
  profitFactor = 0,
  avgWin,
  bestTrade,
  avgLoss,
  biggestLoss,
  bestDay,
  worstDay,
  periodTradingDayCount,
  showEquity,
  mobileEquitySlot,
  expectancyData,
  streakData,
  hourData,
  maxDrawdownSlot,
  bestWinStreak,
  liveAccountValue = null,
  timeframeLabel = "",
  heroDisplayValue = null,
  equityCurveUsesAccountBalance = false,
}: DashboardStatsGridProps) {
  if (!isPro) {
    return (
      <div className="flex flex-col gap-2 lg:space-y-3">
        <FreeDashboardKpis
          totalTrades={totalTrades}
          winRate={winRate}
          avgRR={avgRR}
          avgMaxRrReached={avgMaxRrReached}
          totalPnL={totalPnL}
          profitFactor={profitFactor}
          bestWinStreak={bestWinStreak}
          showEquity={showEquity}
          mobileEquitySlot={mobileEquitySlot}
        />
        <div className="lg:hidden">{liveAccountValue}</div>
      </div>
    )
  }

  const metricChips = buildMobileWebDashboardMetricChips({
    winRate,
    profitFactor,
    avgRR,
    avgMaxRrReached,
    totalTrades,
    expectancy: expectancyData?.expectancy ?? null,
  })

  return (
    <div className="flex flex-col gap-2 lg:block lg:space-y-3">
      {/* Phone: native-style hero + equity curve + 6-chip strip. */}
      <div className="flex min-w-0 flex-col gap-3 lg:hidden">
        <MobileWebDashboardHero
          title={mobileWebDashboardHeroTitle(equityCurveUsesAccountBalance)}
          periodTitle={timeframeLabel}
          tradeCount={totalTrades}
          displayValue={heroDisplayValue}
          netPnL={totalPnL}
        />
        {showEquity ? mobileEquitySlot : null}
        <MobileWebDashboardMetricStrip chips={metricChips} />
      </div>

      <div className="tt-dash-strip tt-dash-hide-desktop-v1 hidden lg:flex">
        <StripStat
          title="P&L"
          value={formatCurrency(totalPnL)}
          positive={dashboardSignedPnlPositiveFlag(totalPnL)}
        />
        <StripStat title="Win %" value={`${winRate.toFixed(1)}%`} />
        <StripStat title="Trades" value={formatNumber(totalTrades)} />
        <StripStat title="Avg RR" value={formatRR(avgRR)} />
        <StripStat
          title="Avg Max R"
          value={formatRR(avgMaxRrReached)}
        />
        <StripStat
          title="Profit Factor"
          value={formatProfitFactor(profitFactor)}
          positive={
            profitFactor == null
              ? undefined
              : profitFactor >= 1
                ? true
                : profitFactor > 0
                  ? false
                  : undefined
          }
        />
      </div>
      <div className="tt-dash-hide-desktop-v1 hidden lg:block">
        <p className="tt-dash-section-title">Performance</p>
        <p className="tt-dash-section-subtitle mb-2">
          Outcome quality for this period
        </p>
      </div>
      <div className="tt-dash-hide-desktop-v1 hidden lg:grid lg:grid-cols-2 lg:gap-3">
        <Stat
          title="Best Win Streak"
          value={bestWinStreak}
          subtitle={bestWinStreakSubtitle(bestWinStreak)}
        />
        <ExpectancyStat expectancyData={expectancyData} />
        <Stat
          title="Avg Max R:R Reached"
          value={formatRR(avgMaxRrReached)}
        />
        <Stat
          title="Avg Win"
          value={formatCurrency(avgWin)}
          positive={dashboardSignedPnlPositiveFlag(avgWin)}
        />
        <Stat
          title="Best Trade"
          value={formatCurrency(bestTrade)}
          positive={dashboardSignedPnlPositiveFlag(bestTrade)}
        />
        <Stat
          title="Avg Loss"
          value={formatCurrency(avgLoss)}
          positive={dashboardSignedPnlPositiveFlag(avgLoss)}
        />
        <Stat
          title="Big Loss"
          value={formatCurrency(biggestLoss)}
          positive={dashboardSignedPnlPositiveFlag(biggestLoss)}
        />
        <DashboardBestDayStat bestDay={bestDay} />
        <DashboardWorstDayStat
          worstDay={worstDay}
          periodTradingDayCount={periodTradingDayCount}
        />
      </div>

      {/* Desktop column: streaks / hours / drawdown stay in the left rail. */}
      <div className="tt-dash-hide-desktop-v1 hidden lg:block lg:space-y-3">
        <DashboardStreaksCard streakData={streakData} />
        <DashboardTradingHoursCard hourData={hourData} />
        {maxDrawdownSlot}
      </div>
    </div>
  )
}
