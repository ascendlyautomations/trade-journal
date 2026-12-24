"use client"

import BacktestLabEquityCurve from "@/app/components/backtest/BacktestLabEquityCurve"
import BacktestLabReportSection from "@/app/components/backtest/BacktestLabReportSection"
import BacktestLabStatsGrid, {
  BacktestLabKeyMetricsAside,
  BacktestLabMetricStrip,
} from "@/app/components/backtest/BacktestLabStatsGrid"
import type { PeriodTradeStats } from "@/lib/periodTradeStats"
import type { EquityChartPoint } from "@/app/components/dashboard/DashboardEquityCurve"

type BacktestLabOverviewPanelProps = {
  periodStats: PeriodTradeStats
  expectancy: number | null
  maxDrawdown: number
  equityChartData: EquityChartPoint[]
  proFeatureUnlocked: boolean
  filteredTrades: Record<string, unknown>[]
  reportDateRangeLabel: string
  viewerUserId?: string
  onLogTrade: () => void
}

export default function BacktestLabOverviewPanel({
  periodStats,
  expectancy,
  maxDrawdown,
  equityChartData,
  proFeatureUnlocked,
  filteredTrades,
  reportDateRangeLabel,
  viewerUserId,
  onLogTrade,
}: BacktestLabOverviewPanelProps) {
  const profitFactor =
    periodStats.profitFactorInfinite ? null : periodStats.profitFactor

  return (
    <div className="tt-backtest-v2-stack">
      <div className="lg:hidden">
        <BacktestLabStatsGrid
          periodStats={periodStats}
          expectancy={expectancy}
          maxDrawdown={maxDrawdown}
        />
      </div>

      <div className="hidden lg:block">
        <BacktestLabMetricStrip periodStats={periodStats} />
      </div>

      <div className="tt-backtest-v2-overview-split">
        <div className="tt-backtest-v2-card min-w-0 p-2.5 md:p-3.5">
          <p className="tt-backtest-v2-section-title">Equity curve</p>
          <BacktestLabEquityCurve
            data={equityChartData}
            isPro={proFeatureUnlocked}
            totalTrades={periodStats.totalTrades}
            profitFactor={profitFactor}
            onLogTrade={onLogTrade}
            embedInV2Plot
          />
        </div>
        <div className="hidden min-w-0 lg:flex lg:flex-col lg:gap-[var(--tt-backtest-v2-stack-gap,0.75rem)]">
          <BacktestLabKeyMetricsAside
            periodStats={periodStats}
            expectancy={expectancy}
            maxDrawdown={maxDrawdown}
          />
        </div>
      </div>

      <div className="hidden lg:block">
        <BacktestLabStatsGrid
          periodStats={periodStats}
          expectancy={expectancy}
          maxDrawdown={maxDrawdown}
          variant="desktop-extended"
        />
      </div>

      <BacktestLabReportSection
        trades={filteredTrades}
        dateRangeLabel={reportDateRangeLabel}
        viewerUserId={viewerUserId}
      />
    </div>
  )
}