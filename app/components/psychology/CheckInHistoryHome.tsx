"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import {
  buildCheckInHistorySummaries,
  checkInHistoryDayMatchesFilter,
  formatCheckInHistoryDateLabel,
  formatCheckInHistoryTradeCountLabel,
  psychologyPreviewParts,
  type CheckInHistoryContentFilter,
  type CheckInHistoryDaySummary,
} from "@/lib/psychology/checkInHistory"
import type { TraderDailyCheckIn } from "@/lib/dailyCheckIn/types"
import type { PsychologyReportTrade } from "@/lib/psychology/reports/types"
import { formatHours } from "@/lib/psychology/display"
import { stressLabel } from "@/lib/dailyCheckIn/types"
import {
  formatPsychologyMoney,
  formatPsychologyWinRate,
} from "@/lib/psychology/reports/format"

const FILTERS: CheckInHistoryContentFilter[] = ["all", "trades", "psychology"]

const FILTER_LABELS: Record<CheckInHistoryContentFilter, string> = {
  all: "All",
  trades: "Trades",
  psychology: "Psychology",
}

type CheckInHistoryHomeProps = {
  checkIns: TraderDailyCheckIn[]
  trades: PsychologyReportTrade[]
  loadError?: string | null
  onRetry?: () => void
}

export default function CheckInHistoryHome({
  checkIns,
  trades,
  loadError,
  onRetry,
}: CheckInHistoryHomeProps) {
  const [filter, setFilter] = useState<CheckInHistoryContentFilter>("all")
  const summaries = useMemo(
    () => buildCheckInHistorySummaries(checkIns, trades),
    [checkIns, trades]
  )
  const filtered = summaries.filter((row) =>
    checkInHistoryDayMatchesFilter(row, filter)
  )

  if (loadError) {
    return (
      <section className="tt-psych-v2-card">
        <p className="text-sm text-[color:var(--tt-negative)]">
          {loadError}{" "}
          {onRetry ? (
            <button
              type="button"
              className="tt-psych-v2-link underline"
              onClick={() => onRetry()}
            >
              Retry
            </button>
          ) : null}
        </p>
      </section>
    )
  }

  if (summaries.length === 0) {
    return (
      <section className="tt-psych-v2-card text-center">
        <p className="font-medium text-[color:var(--tt-text)]">No history yet</p>
        <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">
          Log daily check-ins and trades to build your history.
        </p>
      </section>
    )
  }

  return (
    <div className="tt-check-in-history-home min-w-0" data-testid="checkInHistory.list">
      <div
        className="tt-trades-v2-filter-bar tt-dash-v2-filter-toolbar tt-check-in-history-toolbar relative z-10 flex w-full flex-wrap items-center justify-start gap-2 px-2 py-2"
        role="toolbar"
        aria-label="History filter"
      >
        <div className="tt-check-in-history-segmented" role="group" aria-label="Content filter">
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`tt-check-in-history-segment ${
                filter === value ? "tt-check-in-history-segment--active" : ""
              }`}
              aria-pressed={filter === value}
            >
              {FILTER_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="tt-psych-v2-card text-center text-sm text-[color:var(--tt-text-secondary)]">
          No days match this filter.
        </section>
      ) : (
        <ul className="tt-check-in-history-list m-0 list-none p-0">
          {filtered.map((day) => (
            <li key={day.dateKey}>
              <HistoryDayCard summary={day} filter={filter} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function HistoryDayCard({
  summary,
  filter,
}: {
  summary: CheckInHistoryDaySummary
  filter: CheckInHistoryContentFilter
}) {
  const winRate =
    summary.tradeCount > 0
      ? formatPsychologyWinRate(summary.winCount / summary.tradeCount)
      : null
  const pnlClass =
    summary.tradeCount === 0
      ? ""
      : summary.totalPnL > 0
        ? "text-[color:var(--tt-positive)]"
        : summary.totalPnL < 0
          ? "text-[color:var(--tt-negative)]"
          : "text-[color:var(--tt-text)]"

  const psychologyLine = summary.checkIn
    ? psychologyPreviewParts(summary.checkIn).join(" · ")
    : ""

  return (
    <Link
      href={`/check-in-history/${summary.dateKey}`}
      className="tt-check-in-history-card"
    >
      <div className="tt-check-in-history-card__date">
        <span className="tt-check-in-history-card__date-label">
          {formatCheckInHistoryDateLabel(summary.dateKey)}
        </span>
      </div>

      {filter === "psychology" ? (
        <div className="tt-check-in-history-card__body tt-check-in-history-card__body--single">
          {psychologyLine ? (
            <p className="tt-check-in-history-card__psych-text">{psychologyLine}</p>
          ) : (
            <p className="tt-check-in-history-card__muted">No psychology check-in</p>
          )}
        </div>
      ) : filter === "trades" ? (
        <div className="tt-check-in-history-card__body tt-check-in-history-card__body--single">
          {summary.tradeCount > 0 ? (
            <TradesMetrics summary={summary} pnlClass={pnlClass} winRate={winRate} />
          ) : (
            <p className="tt-check-in-history-card__muted">No trades</p>
          )}
        </div>
      ) : (
        <div className="tt-check-in-history-card__body">
          <div className="tt-check-in-history-card__col">
            <p className="tt-check-in-history-card__col-kicker">Trading</p>
            {summary.tradeCount > 0 ? (
              <TradesMetrics summary={summary} pnlClass={pnlClass} winRate={winRate} compact />
            ) : (
              <p className="tt-check-in-history-card__muted">No trades</p>
            )}
          </div>
          <div className="tt-check-in-history-card__col">
            <p className="tt-check-in-history-card__col-kicker">Psychology</p>
            {psychologyLine ? (
              <p className="tt-check-in-history-card__psych-text">{psychologyLine}</p>
            ) : summary.checkIn ? (
              <LegacyPsychologyPreview checkIn={summary.checkIn} />
            ) : (
              <p className="tt-check-in-history-card__muted">No check-in</p>
            )}
          </div>
        </div>
      )}
    </Link>
  )
}

function TradesMetrics({
  summary,
  pnlClass,
  winRate,
  compact = false,
}: {
  summary: CheckInHistoryDaySummary
  pnlClass: string
  winRate: string | null
  compact?: boolean
}) {
  if (compact) {
    return (
      <p className="tt-check-in-history-card__trade-line">
        <span className={`font-semibold tabular-nums ${pnlClass}`}>
          {summary.totalPnL >= 0 ? "+" : ""}
          {formatPsychologyMoney(summary.totalPnL)}
        </span>
        <span className="tt-check-in-history-card__sep">·</span>
        <span>{formatCheckInHistoryTradeCountLabel(summary.tradeCount)}</span>
        {winRate ? (
          <>
            <span className="tt-check-in-history-card__sep">·</span>
            <span>{winRate} win</span>
          </>
        ) : null}
      </p>
    )
  }

  return (
    <dl className="tt-check-in-history-metrics m-0">
      <div className="tt-check-in-history-metrics__item">
        <dt>P&amp;L</dt>
        <dd className={pnlClass}>
          {summary.totalPnL >= 0 ? "+" : ""}
          {formatPsychologyMoney(summary.totalPnL)}
        </dd>
      </div>
      <div className="tt-check-in-history-metrics__item">
        <dt>Trades</dt>
        <dd>{formatCheckInHistoryTradeCountLabel(summary.tradeCount)}</dd>
      </div>
      {winRate ? (
        <div className="tt-check-in-history-metrics__item">
          <dt>Win rate</dt>
          <dd>{winRate}</dd>
        </div>
      ) : null}
    </dl>
  )
}

function LegacyPsychologyPreview({ checkIn }: { checkIn: TraderDailyCheckIn }) {
  const legacy: string[] = []
  if (checkIn.sleepHours != null) legacy.push(`${formatHours(checkIn.sleepHours)} Sleep`)
  if (checkIn.focusLevel != null) legacy.push(`Focus ${checkIn.focusLevel}/5`)
  if (checkIn.stressLevel != null) {
    legacy.push(`Stress ${stressLabel(checkIn.stressLevel)}`)
  }
  const line = legacy.join(" · ")
  return line ? (
    <p className="tt-check-in-history-card__psych-text">{line}</p>
  ) : (
    <p className="tt-check-in-history-card__muted">Check-in recorded</p>
  )
}