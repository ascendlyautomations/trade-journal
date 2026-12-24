"use client"

import dynamic from "next/dynamic"
import { forwardRef, Suspense } from "react"
import type { TradingReportsSectionHandle } from "@/app/components/trading-reports/TradingReportsSection"
import type { DashboardTradingReportScope } from "@/lib/dashboardTradingReportScope"
import type { DashboardTradeRow } from "./dashboardTypes"

const TradingReportsSection = dynamic(
  () => import("@/app/components/trading-reports/TradingReportsSection"),
  {
    ssr: false,
    loading: () => <div className="h-20 animate-pulse rounded-xl bg-white/5" />,
  }
)

type DashboardTradingReportsProps = {
  userId: string
  trades: DashboardTradeRow[]
  reportScope: DashboardTradingReportScope
  requiresFullReportJournal?: boolean
}

const DashboardTradingReports = forwardRef<
  TradingReportsSectionHandle,
  DashboardTradingReportsProps
>(function DashboardTradingReports(
  { userId, trades, reportScope, requiresFullReportJournal = false },
  ref
) {
  return (
    <Suspense fallback={null}>
      <TradingReportsSection
        ref={ref}
        userId={userId}
        trades={trades}
        reportScope={reportScope}
        requiresFullReportJournal={requiresFullReportJournal}
      />
    </Suspense>
  )
})

export default DashboardTradingReports
