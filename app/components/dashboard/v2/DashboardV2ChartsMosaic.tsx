"use client"

import DashboardDesktopTerminal, {
  type DashboardDesktopTerminalProps,
} from "@/app/components/dashboard/DashboardDesktopTerminal"
import { dashV2SectionTitle } from "./dashboardV2Styles"

type Props = DashboardDesktopTerminalProps & {
  symbolPerformanceRows: Array<{
    ticker: string
    totalTrades: number
    wins: number
    winRate: number
    totalPnL: number
    avgRR: number | null
  }>
  hasAnyTrades: boolean
}

export default function DashboardV2ChartsMosaic({
  symbolPerformanceRows,
  hasAnyTrades,
  deferredSectionsReady,
  weekdayData,
  longShortPerformance,
  holdTimeStats,
  totalTrades,
  sessionPieData,
  ...terminalProps
}: Props) {
  return (
    <section className="tt-dash-v2-charts-mosaic hidden lg:block">
      <p className={`${dashV2SectionTitle} tt-dash-v2-mosaic-major-title`}>
        Trading analytics
      </p>
      <DashboardDesktopTerminal
        {...terminalProps}
        deferredSectionsReady={deferredSectionsReady}
        weekdayData={weekdayData}
        longShortPerformance={longShortPerformance}
        holdTimeStats={holdTimeStats}
        totalTrades={totalTrades}
        sessionPieData={sessionPieData}
        symbolPerformanceRows={symbolPerformanceRows}
        hasAnyTrades={hasAnyTrades}
        presentation="chartsOnly"
        includeTradingBehavior={false}
      />
    </section>
  )
}