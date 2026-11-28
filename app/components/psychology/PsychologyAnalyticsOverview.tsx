"use client"

import { buildDashboardPsychologyStats } from "@/lib/psychology/dashboardStats"
import type { PsychologyAnalyticsReport } from "@/lib/psychology/reports/types"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "@/lib/psychology/reports/types"
import { psychologyAnalyticsOverviewCounts } from "@/lib/psychology/psychologyProgressMessaging"
import { stressAverageDisplayText } from "@/lib/psychology/display"
import {
  formatScopePsychologyMetric,
  type ScopePsychologyTradeMetrics,
} from "@/lib/psychology/scopePsychologyTradeMetrics"
import type { ReactNode } from "react"

type PsychologyAnalyticsOverviewProps = {
  report: PsychologyAnalyticsReport
  journalTrades: readonly PsychologyReportTrade[]
  checkIns: readonly TraderDailyCheckIn[]
  filterRow?: ReactNode
  scopePsychologyMetrics: ScopePsychologyTradeMetrics
}

const PSYCHOLOGY_INSIGHTS_INFO =
  "Cards compare trades in this filter with the daily check-in on the same trading day. They cover sleep, mental state, conviction, discipline, emotion, behavior after losses, and how often you trade. A card appears when that comparison has a matched sample."

export function psychologyInsightsDisclaimerText(): string {
  return PSYCHOLOGY_INSIGHTS_INFO
}

export default function PsychologyAnalyticsOverview({
  report,
  journalTrades,
  checkIns,
  filterRow,
  scopePsychologyMetrics,
}: PsychologyAnalyticsOverviewProps) {
  const counts = psychologyAnalyticsOverviewCounts(report, journalTrades, checkIns)
  const { summary, showMetrics } = buildDashboardPsychologyStats(journalTrades, checkIns)

  return (
    <section className="space-y-3" data-testid="psychologyAnalytics.overview">
      {filterRow}

      <div className="grid grid-cols-3 gap-2">
        <CountTile label="Check-in days" value={counts.checkInPsychDays} />
        <CountTile label="Qualifying trades" value={counts.scopedTradeCount} />
        <CountTile label="Matched days" value={counts.matchedDayCount} />
      </div>

      {showMetrics ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 max-md:p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            Your trades in this scope
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-sm max-md:grid-cols-2">
            <MetricCell
              label="Win rate"
              value={formatScopePsychologyMetric("winRate", scopePsychologyMetrics)}
            />
            <MetricCell
              label="Average P&L"
              value={formatScopePsychologyMetric("averagePnL", scopePsychologyMetrics)}
            />
            <MetricCell
              label="Average conviction"
              value={formatScopePsychologyMetric(
                "averageConviction",
                scopePsychologyMetrics
              )}
            />
            <MetricCell
              label="Average execution rating"
              value={formatScopePsychologyMetric(
                "averageExecutionRating",
                scopePsychologyMetrics
              )}
            />
            <MetricCell
              label="Plan adherence"
              value={formatScopePsychologyMetric(
                "planAdherence",
                scopePsychologyMetrics
              )}
            />
            <MetricCell
              label="Psychology coverage"
              value={formatScopePsychologyMetric(
                "psychologyCoverage",
                scopePsychologyMetrics
              )}
            />
          </div>
        </div>
      ) : null}

      {showMetrics && summary.checkInCount > 0 ? (
        <div
          className="rounded-xl border border-white/10 bg-white/5 p-4 max-md:p-3"
          data-testid="psychologyAnalytics.checkInTrends"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            Daily check-in trends (matched trading days · {summary.checkInCount})
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-gray-300">
            {summary.averageSleepHours != null ? (
              <TrendRow label="Avg sleep" value={`${summary.averageSleepHours.toFixed(1)} h`} />
            ) : null}
            {summary.averageMorningRating != null ? (
              <TrendRow
                label="Morning rating"
                value={summary.averageMorningRating.toFixed(1)}
              />
            ) : null}
            {summary.averageStress != null ? (
              <TrendRow
                label="Stress"
                value={stressAverageDisplayText(summary.averageStress)}
              />
            ) : null}
            {summary.averageEnergy != null ? (
              <TrendRow label="Energy" value={summary.averageEnergy.toFixed(1)} />
            ) : null}
            {summary.averageFocus != null ? (
              <TrendRow label="Focus" value={summary.averageFocus.toFixed(1)} />
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  )
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-3 text-center max-md:py-2">
      <p className="text-lg font-semibold tabular-nums text-white">{value}</p>
      <p className="mt-0.5 text-[10px] leading-tight text-gray-500">{label}</p>
    </div>
  )
}

function MetricCell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase text-gray-500">{label}</p>
      <p className="font-semibold tabular-nums text-white">{value}</p>
    </div>
  )
}

function TrendRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] uppercase text-gray-500">{label}</p>
      <p className="font-medium tabular-nums text-white">{value}</p>
    </div>
  )
}