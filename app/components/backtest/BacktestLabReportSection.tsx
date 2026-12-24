"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import TradingReportModal from "@/app/components/trading-reports/TradingReportModal"
import {
  dashboardInsightCardClass,
  dashboardInsightHelperClass,
  dashboardInsightTitleClass,
} from "@/app/components/dashboard/dashboardInsightStyles"
import { generateTradingReportForTrades } from "@/lib/tradingReports/generateTradingReport"
import type { TradingReportPeriodKey } from "@/lib/tradingReports/tradingReportTypes"
import { tradesSelectedTradeHref } from "@/lib/tradesSelectedTrade"

export type BacktestLabReportSectionProps = {
  trades: any[]
  dateRangeLabel: string
  viewerUserId?: string | null
  minTrades?: number
}

const FIXED_PERIOD: TradingReportPeriodKey = "monthly_this"

export default function BacktestLabReportSection({
  trades,
  dateRangeLabel,
  viewerUserId,
  minTrades = 3,
}: BacktestLabReportSectionProps) {
  const router = useRouter()
  const [open, setOpen] = useState(false)

  const report = useMemo(
    () =>
      generateTradingReportForTrades(trades, {
        title: "Backtest Lab Report",
        dateRangeLabel,
        kind: "monthly",
      }),
    [trades, dateRangeLabel]
  )

  const bestTrade = useMemo(() => {
    if (!report.bestTradeId) return null
    return trades.find((t) => String(t.id) === report.bestTradeId) ?? null
  }, [report.bestTradeId, trades])

  const canGenerate = trades.length >= minTrades

  return (
    <section className="mb-0">
      <div className={`${dashboardInsightCardClass} flex flex-col gap-2`}>
        <div>
          <h2 className={dashboardInsightTitleClass}>Performance report</h2>
          <p className={dashboardInsightHelperClass}>
            Strategy, session, and weekday insights for your filtered backtest trades
            only.
          </p>
        </div>
        {canGenerate ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="tt-backtest-v2-btn-primary"
          >
            View backtest report
          </button>
        ) : (
          <p className={dashboardInsightHelperClass}>
            Log at least {minTrades} backtest trades in this filter set to generate a
            report.
          </p>
        )}
      </div>

      <TradingReportModal
        open={open}
        onClose={() => setOpen(false)}
        report={report}
        periodKey={FIXED_PERIOD}
        onPeriodChange={() => {}}
        hidePeriodSelector
        bestTradeHeading="Best trade in selection"
        bestTrade={bestTrade}
        viewerUserId={viewerUserId}
        onViewTrade={(trade) => {
          if (trade.id) router.push(tradesSelectedTradeHref(String(trade.id)))
        }}
      />
    </section>
  )
}
