"use client"

import type { ReactNode } from "react"
import DashboardAnalytics from "@/app/components/dashboard/DashboardAnalytics"
import DashboardHoldTime from "@/app/components/dashboard/DashboardHoldTime"
import DashboardInsights from "@/app/components/dashboard/DashboardInsights"
import DashboardRecentTrades from "@/app/components/dashboard/DashboardRecentTrades"
import { DashboardPsychologyInsightsSlot } from "@/app/components/dashboard/DashboardPsychologyInsights"
import { DashboardV2ReportsPanel } from "@/app/components/dashboard/DashboardDesktopLower"
import type { DashboardTradeRow } from "@/app/components/dashboard/dashboardTypes"
import type { DashboardClientInsightsResult } from "@/lib/analytics/dashboardClientInsights"
import type { HoldTimeStats } from "@/lib/dashboardHoldTimeStats"
import type { LongShortPerformance } from "@/lib/dashboardLongShortStats"
import type { WeekdayChartPoint } from "@/app/components/dashboard/DashboardWeekdayChart"
import type { DashboardTradingReportScope } from "@/lib/dashboardTradingReportScope"
import type { TradingReportPeriodKey } from "@/lib/tradingReports/tradingReportTypes"

type BestSetup = {
  strategy: string
  trades: number
  winRate: number
  totalPnL: number
}

export type DashboardV2LowerColumnsProps = {
  isPro?: boolean
  deferredSectionsReady: boolean
  totalTrades: number
  holdTimeStats: HoldTimeStats
  longShortPerformance: LongShortPerformance
  weekdayData: WeekdayChartPoint[]
  symbolPerformanceRows: Array<{
    ticker: string
    totalTrades: number
    wins: number
    winRate: number
    totalPnL: number
    avgRR: number | null
  }>
  hasAnyTrades: boolean
  showInsights: boolean
  showBestSetup: boolean
  showWorstSetup: boolean
  showWarnings: boolean
  hasTradingDayTimeSource: boolean
  clientInsights: DashboardClientInsightsResult
  insights: string[]
  combinedInsights: string[]
  worstInsight: string | null
  warnings: string[]
  insightBestSymbol: string | null
  insightBestSymbolAvg: number
  insightBestWeekday: string | null
  insightBestWeekdayAvg: number
  bestSetup: BestSetup | null
  recentTrades?: DashboardTradeRow[]
  onSelectTrade?: (trade: DashboardTradeRow) => void
  userId?: string
  reportTrades?: DashboardTradeRow[]
  reportScope?: DashboardTradingReportScope
  requiresFullReportJournal?: boolean
  onOpenReportPeriod?: (key: TradingReportPeriodKey) => void
  onOpenPsychologyReport?: (reportId?: string) => void
}

function MosaicPanel({
  children,
  className = "",
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`tt-dash-v2-lower-card w-full min-w-0 rounded-xl border border-white/10 bg-white/10 p-4 ${className}`.trim()}
    >
      {children}
    </section>
  )
}

export default function DashboardV2LowerColumns({
  isPro = true,
  deferredSectionsReady,
  totalTrades,
  holdTimeStats,
  longShortPerformance,
  weekdayData,
  symbolPerformanceRows,
  hasAnyTrades,
  showInsights,
  showBestSetup,
  showWorstSetup,
  showWarnings,
  hasTradingDayTimeSource,
  clientInsights,
  insights,
  combinedInsights,
  worstInsight,
  warnings,
  insightBestSymbol,
  insightBestSymbolAvg,
  insightBestWeekday,
  insightBestWeekdayAvg,
  bestSetup,
  recentTrades,
  onSelectTrade,
  userId,
  reportTrades,
  reportScope,
  requiresFullReportJournal,
  onOpenReportPeriod,
  onOpenPsychologyReport,
}: DashboardV2LowerColumnsProps) {
  const insightsProps = {
    showInsights,
    showBestSetup,
    showWorstSetup,
    showWarnings,
    totalTrades,
    hasTradingDayTimeSource,
    clientInsights,
    insights,
    combinedInsights,
    worstInsight,
    warnings,
    insightBestSymbol,
    insightBestSymbolAvg,
    insightBestWeekday,
    insightBestWeekdayAvg,
    bestSetup,
  }

  const showJournalTail =
    deferredSectionsReady &&
    userId &&
    reportTrades &&
    reportScope &&
    onOpenReportPeriod &&
    recentTrades &&
    onSelectTrade

  return (
    <div className="tt-dash-v2-lower-columns hidden lg:flex" data-testid="dashboard.v2.lowerColumns">
      <div className="tt-dash-v2-lower-column">
        {isPro ? (
          <MosaicPanel>
            <p className="tt-dash-section-title mb-3 text-[length:var(--tt-font-body)]">
              Hold Time
            </p>
            <DashboardHoldTime stats={holdTimeStats} totalTrades={totalTrades} embedded />
          </MosaicPanel>
        ) : null}

        <DashboardInsights {...insightsProps} column="left" />

        {showJournalTail ? (
          <DashboardRecentTrades
            presentation="journal"
            trades={recentTrades}
            hasAnyTrades={hasAnyTrades}
            onSelectTrade={onSelectTrade}
            viewAllHref="/trades"
            className="tt-dash-v2-lower-card w-full min-w-0"
          />
        ) : null}
      </div>

      <div className="tt-dash-v2-lower-column">
        {isPro ? (
          <MosaicPanel className="overflow-x-auto">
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
          </MosaicPanel>
        ) : null}

        <DashboardInsights {...insightsProps} column="right" />

        <DashboardPsychologyInsightsSlot slot="desktop" />

        {showJournalTail ? (
          <DashboardV2ReportsPanel
            userId={userId}
            trades={reportTrades}
            reportScope={reportScope}
            requiresFullReportJournal={requiresFullReportJournal}
            onOpenPeriod={onOpenReportPeriod}
            onOpenPsychology={onOpenPsychologyReport}
            className="tt-dash-v2-lower-card w-full min-w-0"
          />
        ) : null}
      </div>
    </div>
  )
}