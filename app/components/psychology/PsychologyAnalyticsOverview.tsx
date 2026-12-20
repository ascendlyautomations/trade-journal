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
import { Brain, ClipboardList } from "lucide-react"
import HelpHint from "@/app/components/ui/HelpHint"
import {
  PSYCHOLOGY_CHECKIN_OVERVIEW_HELP,
  PSYCHOLOGY_PSYCHOLOGY_COVERAGE_HELP,
  PSYCHOLOGY_QUALIFYING_TRADES_HELP,
} from "@/lib/psychology/psychologyV2HelpCopy"

type PsychologyAnalyticsOverviewProps = {
  report: PsychologyAnalyticsReport
  journalTrades: readonly PsychologyReportTrade[]
  checkIns: readonly TraderDailyCheckIn[]
  filterRow?: ReactNode
  statusRow?: ReactNode
  scopePsychologyMetrics: ScopePsychologyTradeMetrics
  variant?: "legacy" | "v2"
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
  statusRow,
  scopePsychologyMetrics,
  variant = "legacy",
}: PsychologyAnalyticsOverviewProps) {
  const counts = psychologyAnalyticsOverviewCounts(report, journalTrades, checkIns)
  const { summary, showMetrics } = buildDashboardPsychologyStats(journalTrades, checkIns)

  if (variant === "v2") {
    const avgPnL = scopePsychologyMetrics.averagePnL
    const pnlClass =
      avgPnL == null
        ? ""
        : avgPnL > 0
          ? "text-[color:var(--tt-positive)]"
          : avgPnL < 0
            ? "text-[color:var(--tt-negative)]"
            : ""

    return (
      <section className="tt-psych-v2-overview" data-testid="psychologyAnalytics.overview">
        {filterRow}
        {statusRow ? <div className="tt-psych-v2-overview-status">{statusRow}</div> : null}

        <div className="tt-psych-v2-overview-duo">
          <div className="tt-psych-v2-card tt-psych-v2-overview-card">
            <OverviewCardHeader
              icon={Brain}
              title="Trading psychology"
              support={
                <>
                  {counts.scopedTradeCount} qualifying trades in this scope
                  <HelpHint
                    body={PSYCHOLOGY_QUALIFYING_TRADES_HELP}
                    className="ml-1 align-middle"
                  />
                </>
              }
            />
            <div className="tt-psych-v2-overview-metric-grid">
              <OverviewMetric label="Win rate" value={formatScopePsychologyMetric("winRate", scopePsychologyMetrics)} />
              <OverviewMetric
                label="Average P&L"
                value={formatScopePsychologyMetric("averagePnL", scopePsychologyMetrics)}
                valueClassName={pnlClass}
              />
              <OverviewMetric
                label="Plan adherence"
                value={formatScopePsychologyMetric("planAdherence", scopePsychologyMetrics)}
              />
              <OverviewMetric
                label="Psychology coverage"
                value={formatScopePsychologyMetric("psychologyCoverage", scopePsychologyMetrics)}
                helpBody={PSYCHOLOGY_PSYCHOLOGY_COVERAGE_HELP}
              />
              <OverviewMetric
                label="Avg conviction"
                value={formatScopePsychologyMetric("averageConviction", scopePsychologyMetrics)}
              />
              <OverviewMetric
                label="Avg execution"
                value={formatScopePsychologyMetric(
                  "averageExecutionRating",
                  scopePsychologyMetrics
                )}
              />
            </div>
          </div>

          <div
            className="tt-psych-v2-card tt-psych-v2-overview-card"
            data-testid="psychologyAnalytics.checkInTrends"
          >
            <OverviewCardHeader
              icon={ClipboardList}
              title="Daily check-in"
              support={
                <>
                  {counts.matchedDayCount} matched trading days · {counts.checkInPsychDays}{" "}
                  journal check-ins (history)
                  <HelpHint
                    body={PSYCHOLOGY_CHECKIN_OVERVIEW_HELP}
                    className="ml-1 align-middle"
                  />
                </>
              }
            />
            {showMetrics && summary.checkInCount > 0 ? (
              <div className="tt-psych-v2-overview-metric-grid">
                {summary.averageSleepHours != null ? (
                  <OverviewMetric
                    label="Avg sleep"
                    value={`${summary.averageSleepHours.toFixed(1)} h`}
                  />
                ) : null}
                {summary.averageSleepQuality != null ? (
                  <OverviewMetric
                    label="Sleep quality"
                    value={summary.averageSleepQuality.toFixed(1)}
                  />
                ) : null}
                {summary.averageMorningRating != null ? (
                  <OverviewMetric
                    label="Morning rating"
                    value={summary.averageMorningRating.toFixed(1)}
                  />
                ) : null}
                {summary.averageStress != null ? (
                  <OverviewMetric
                    label="Stress"
                    value={stressAverageDisplayText(summary.averageStress)}
                  />
                ) : null}
                {summary.averageEnergy != null ? (
                  <OverviewMetric label="Energy" value={summary.averageEnergy.toFixed(1)} />
                ) : null}
                {summary.averageFocus != null ? (
                  <OverviewMetric label="Focus" value={summary.averageFocus.toFixed(1)} />
                ) : null}
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-[color:var(--tt-text-muted)]">
                No matched check-in days in this scope yet. Complete check-ins on days you trade to
                see trend averages here.
              </p>
            )}
          </div>
        </div>
      </section>
    )
  }

  return (
    <section className="space-y-3" data-testid="psychologyAnalytics.overview">
      {filterRow}

      <div className="grid grid-cols-3 gap-2">
        <CountTile label="Check-in days" value={counts.checkInPsychDays} />
        <CountTile label="Qualifying trades" value={counts.scopedTradeCount} />
        <CountTile label="Matched days" value={counts.matchedDayCount} />
      </div>

      {showMetrics ? (
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 max-lg:p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            Your trades in this scope
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3 text-sm max-lg:grid-cols-2">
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
          className="rounded-xl border border-white/10 bg-white/5 p-4 max-lg:p-3"
          data-testid="psychologyAnalytics.checkInTrends"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-400">
            Daily check-in trends (matched trading days · {summary.checkInCount})
          </p>
          <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-gray-300">
            {summary.averageSleepHours != null ? (
              <TrendRow label="Avg sleep" value={`${summary.averageSleepHours.toFixed(1)} h`} />
            ) : null}
            {summary.averageSleepQuality != null ? (
              <TrendRow
                label="Sleep quality"
                value={summary.averageSleepQuality.toFixed(1)}
              />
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

function OverviewCardHeader({
  icon: Icon,
  title,
  support,
}: {
  icon: typeof Brain
  title: string
  support: ReactNode
}) {
  return (
    <div className="tt-psych-v2-overview-card-head">
      <span className="tt-psych-v2-overview-card-icon" aria-hidden>
        <Icon className="h-4 w-4" strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <h2 className="tt-psych-v2-overview-card-title">{title}</h2>
        <p className="tt-psych-v2-overview-card-support">{support}</p>
      </div>
    </div>
  )
}

function OverviewMetric({
  label,
  value,
  valueClassName = "",
  helpBody,
}: {
  label: string
  value: string
  valueClassName?: string
  helpBody?: string
}) {
  return (
    <div className="tt-psych-v2-overview-metric tt-psych-v2-metric-tile">
      <p className="tt-psych-v2-metric-label">
        {label}
        {helpBody ? <HelpHint body={helpBody} className="ml-0.5 inline align-middle" /> : null}
      </p>
      <p className={`tt-psych-v2-metric-value ${valueClassName}`}>{value}</p>
    </div>
  )
}

function MetricCellV2({
  label,
  value,
  valueClassName = "",
}: {
  label: string
  value: string
  valueClassName?: string
}) {
  return (
    <div className="tt-psych-v2-metric">
      <p className="tt-psych-v2-metric-label">{label}</p>
      <p className={`tt-psych-v2-metric-value ${valueClassName}`}>{value}</p>
    </div>
  )
}

function TrendRowV2({ label, value }: { label: string; value: string }) {
  return (
    <div className="tt-psych-v2-metric">
      <p className="tt-psych-v2-metric-label">{label}</p>
      <p className="tt-psych-v2-metric-value">{value}</p>
    </div>
  )
}

function CountTile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 px-2 py-3 text-center max-lg:py-2">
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