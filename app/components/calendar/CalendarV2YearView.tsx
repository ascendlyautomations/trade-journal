"use client"

import {
  MOBILE_WEB_CALENDAR_MONTH_ABBREV,
  type MobileWebCalendarYearMonth,
  type MobileWebCalendarYearOverview,
} from "@/lib/mobileWebCalendarYear"
import {
  formatSignedTradeCardPnl,
  formatSignedPnlDisplay,
} from "@/lib/formatDisplay"
import { cn } from "@/app/components/ui/cn"

type MonthActivity = "future" | "inactive" | "win" | "loss" | "breakeven"

type CalendarV2YearViewProps = {
  overview: MobileWebCalendarYearOverview
  onSelectMonth: (month: number) => void
}

function monthActivity(card: MobileWebCalendarYearMonth): MonthActivity {
  if (card.isFuture) return "future"
  if (card.tradeCount === 0 && card.tradingDayCount === 0) return "inactive"
  if (card.netPnl > 0) return "win"
  if (card.netPnl < 0) return "loss"
  return "breakeven"
}

function activityLabel(card: MobileWebCalendarYearMonth): string {
  const activity = monthActivity(card)
  if (activity === "inactive" || activity === "future") return "No trades"
  const n = card.tradeCount
  return n === 1 ? "1 trade" : `${n} trades`
}

export default function CalendarV2YearView({
  overview,
  onSelectMonth,
}: CalendarV2YearViewProps) {
  const bestAbbrev =
    overview.bestMonth != null
      ? MOBILE_WEB_CALENDAR_MONTH_ABBREV[overview.bestMonth - 1]
      : null

  const chartValues = overview.months.map((m) =>
    m.isFuture ? 0 : m.netPnl
  )
  const maxAbs = Math.max(...chartValues.map((v) => Math.abs(v)), 1)
  const chartHeightPx = 132

  return (
    <div className="tt-calendar-v2-year-layout flex flex-col gap-4">
      <section className="tt-calendar-v2-year-summary" aria-label="Year summary">
        <h3 className="tt-calendar-v2-year-summary-heading">Year Summary</h3>
        <div className="tt-calendar-v2-year-summary-grid">
          <SummaryMetric
            label="Year P&L"
            value={formatSignedTradeCardPnl(overview.netPnl)}
            tone={
              overview.tradeCount === 0
                ? "neutral"
                : overview.netPnl > 0
                  ? "positive"
                  : overview.netPnl < 0
                    ? "negative"
                    : "neutral"
            }
          />
          <SummaryMetric
            label="Trading Days"
            value={String(overview.tradingDayCount)}
          />
          <SummaryMetric
            label="Win Rate"
            value={
              overview.winRate == null
                ? "—"
                : `${overview.winRate.toFixed(1)}%`
            }
          />
          <SummaryMetric
            label="Best Month"
            value={
              bestAbbrev && overview.bestMonthPnl != null
                ? `${bestAbbrev} ${formatSignedTradeCardPnl(overview.bestMonthPnl)}`
                : "—"
            }
            tone={
              overview.bestMonthPnl != null && overview.bestMonthPnl > 0
                ? "positive"
                : overview.bestMonthPnl != null && overview.bestMonthPnl < 0
                  ? "negative"
                  : "neutral"
            }
          />
        </div>
      </section>

      <div
        className="tt-calendar-v2-year-month-grid grid grid-cols-3 gap-2 md:gap-2.5"
        role="list"
        aria-label="Months"
      >
        {overview.months.map((card) => {
          const activity = monthActivity(card)
          const inactive = activity === "inactive" || activity === "future"
          return (
            <button
              key={card.month}
              type="button"
              disabled={card.isFuture}
              onClick={() => onSelectMonth(card.month)}
              className={cn(
                "tt-calendar-v2-year-month-card",
                activity === "win" && "tt-calendar-v2-year-month-card--win",
                activity === "loss" && "tt-calendar-v2-year-month-card--loss",
                activity === "breakeven" &&
                  "tt-calendar-v2-year-month-card--breakeven",
                (activity === "inactive" || activity === "future") &&
                  "tt-calendar-v2-year-month-card--inactive"
              )}
              aria-label={`${card.abbreviation}, ${formatSignedPnlDisplay(card.netPnl)}`}
            >
              <span className="tt-calendar-v2-year-month-name">
                {card.abbreviation}
              </span>
              <span
                className={cn(
                  "tt-calendar-v2-year-month-pnl tabular-nums",
                  inactive && "tt-calendar-v2-year-month-pnl--muted",
                  activity === "win" && "tt-calendar-v2-year-month-pnl--pos",
                  activity === "loss" && "tt-calendar-v2-year-month-pnl--neg"
                )}
              >
                {inactive
                  ? "$0.00"
                  : formatSignedTradeCardPnl(card.netPnl)}
              </span>
              <span className="tt-calendar-v2-year-month-meta">
                {activityLabel(card)}
              </span>
            </button>
          )
        })}
      </div>

      <section
        className="tt-calendar-v2-year-chart-section"
        aria-label="Monthly P&L"
      >
        <h3 className="tt-calendar-v2-year-summary-heading">Monthly P&L</h3>
        <div
          className="tt-calendar-v2-year-chart"
          style={{ height: chartHeightPx + 28 }}
        >
          <div
            className="tt-calendar-v2-year-chart-bars"
            style={{ height: chartHeightPx }}
          >
            {overview.months.map((card, idx) => {
              const value = chartValues[idx]
              const barHeight = Math.max(
                4,
                Math.round((Math.abs(value) / maxAbs) * (chartHeightPx - 8))
              )
              const tone =
                value > 0 ? "pos" : value < 0 ? "neg" : "neutral"
              return (
                <div
                  key={card.month}
                  className="tt-calendar-v2-year-chart-col"
                >
                  <div className="tt-calendar-v2-year-chart-bar-track">
                    <div
                      className={cn(
                        "tt-calendar-v2-year-chart-bar",
                        `tt-calendar-v2-year-chart-bar--${tone}`
                      )}
                      style={{ height: barHeight }}
                      title={`${card.abbreviation}: ${formatSignedTradeCardPnl(value)}`}
                    />
                  </div>
                  <span className="tt-calendar-v2-year-chart-axis">
                    {card.abbreviation}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </section>
    </div>
  )
}

function SummaryMetric({
  label,
  value,
  tone = "neutral",
}: {
  label: string
  value: string
  tone?: "positive" | "negative" | "neutral"
}) {
  return (
    <div className="tt-calendar-v2-year-summary-metric">
      <p className="tt-calendar-v2-year-summary-label">{label}</p>
      <p
        className={cn(
          "tt-calendar-v2-year-summary-value tabular-nums",
          tone === "positive" && "tt-calendar-v2-year-summary-value--pos",
          tone === "negative" && "tt-calendar-v2-year-summary-value--neg"
        )}
      >
        {value}
      </p>
    </div>
  )
}