import type { TradeForLeaderboard } from "./leaderboardChart.ts"
import { pickWeeklyTopPerformersInRange } from "./exploreWeeklyTopPerformersPick.ts"
import {
  endOfDay,
  getMondayOfWeek,
  getSundayOfWeek,
  startOfDay,
} from "./tradingReports/tradingReportPeriods.ts"

export type WeeklyLeaderboardPeriodKind =
  | "current_week"
  | "previous_week"
  | "earlier_week"
  | "monthly"
  | "yearly"

export type WeeklyLeaderboardPeriod = {
  kind: WeeklyLeaderboardPeriodKind
  start: Date
  end: Date
}

const MAX_WEEK_LOOKBACK = 52
const MAX_MONTH_LOOKBACK = 24
const MAX_YEAR_LOOKBACK = 10

/** Homepage needs at least two slots (e.g. P&L + R:R) before we lock a calendar window. */
export const MIN_WEEKLY_LEADERBOARD_PICKS = 2

export function filterTradesForLeaderboardDateRange(
  trades: TradeForLeaderboard[],
  start: Date,
  end: Date
): TradeForLeaderboard[] {
  const startMs = start.getTime()
  const endMs = end.getTime()
  return trades.filter((trade) => {
    if (!trade?.created_at || !trade.user_id) return false
    const ms = new Date(trade.created_at).getTime()
    return ms >= startMs && ms <= endMs
  })
}

function periodHasQualifyingTraders(
  trades: TradeForLeaderboard[],
  start: Date,
  end: Date
): boolean {
  const picks = pickWeeklyTopPerformersInRange(trades, start, end)
  return picks.length >= MIN_WEEKLY_LEADERBOARD_PICKS
}

function calendarWeekBounds(
  now: Date,
  weeksBeforeCurrent: number
): { start: Date; end: Date } {
  const thisMonday = getMondayOfWeek(startOfDay(now))
  const monday = new Date(thisMonday)
  monday.setDate(thisMonday.getDate() - 7 * weeksBeforeCurrent)
  const start = startOfDay(monday)
  const end =
    weeksBeforeCurrent === 0
      ? endOfDay(now)
      : getSundayOfWeek(monday)
  return { start, end }
}

function calendarYearBounds(
  now: Date,
  yearsBeforeCurrent: number
): { start: Date; end: Date } {
  const year = now.getFullYear() - yearsBeforeCurrent
  const start = startOfDay(new Date(year, 0, 1))
  const end =
    yearsBeforeCurrent === 0
      ? endOfDay(now)
      : endOfDay(new Date(year, 11, 31))
  return { start, end }
}

function calendarMonthBounds(
  now: Date,
  monthsBeforeCurrent: number
): { start: Date; end: Date } {
  const start = startOfDay(
    new Date(now.getFullYear(), now.getMonth() - monthsBeforeCurrent, 1)
  )
  const end =
    monthsBeforeCurrent === 0
      ? endOfDay(now)
      : endOfDay(
          new Date(now.getFullYear(), now.getMonth() - monthsBeforeCurrent + 1, 0)
        )
  return { start, end }
}

/**
 * Resolves the best available leaderboard window when the current week is empty.
 * Priority: this week → last week → earlier weeks → recent calendar months.
 */
export function resolveWeeklyLeaderboardPeriod(
  trades: TradeForLeaderboard[],
  now: Date = new Date()
): WeeklyLeaderboardPeriod | null {
  const current = calendarWeekBounds(now, 0)
  if (periodHasQualifyingTraders(trades, current.start, current.end)) {
    return { kind: "current_week", ...current }
  }

  const previous = calendarWeekBounds(now, 1)
  if (periodHasQualifyingTraders(trades, previous.start, previous.end)) {
    return { kind: "previous_week", ...previous }
  }

  const previousMonth = calendarMonthBounds(now, 1)
  if (
    periodHasQualifyingTraders(
      trades,
      previousMonth.start,
      previousMonth.end
    )
  ) {
    return { kind: "monthly", ...previousMonth }
  }

  for (let weeksAgo = 2; weeksAgo < MAX_WEEK_LOOKBACK; weeksAgo += 1) {
    const bounds = calendarWeekBounds(now, weeksAgo)
    if (periodHasQualifyingTraders(trades, bounds.start, bounds.end)) {
      return { kind: "earlier_week", ...bounds }
    }
  }

  for (let monthsAgo = 0; monthsAgo < MAX_MONTH_LOOKBACK; monthsAgo += 1) {
    const bounds = calendarMonthBounds(now, monthsAgo)
    if (periodHasQualifyingTraders(trades, bounds.start, bounds.end)) {
      return { kind: "monthly", ...bounds }
    }
  }

  for (let yearsAgo = 0; yearsAgo < MAX_YEAR_LOOKBACK; yearsAgo += 1) {
    const bounds = calendarYearBounds(now, yearsAgo)
    if (periodHasQualifyingTraders(trades, bounds.start, bounds.end)) {
      return { kind: "yearly", ...bounds }
    }
  }

  return null
}

export function formatLeaderboardPeriodRange(start: Date, end: Date): string {
  const startYear = start.getFullYear()
  const endYear = end.getFullYear()
  const startLabel = start.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(startYear !== endYear ? { year: "numeric" } : {}),
  })
  const endLabel = end.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  })
  return `${startLabel} – ${endLabel}`
}

function leaderboardPeriodSubtitle(period: WeeklyLeaderboardPeriod): string {
  const range = formatLeaderboardPeriodRange(period.start, period.end)
  return `Public trades · all accounts · ${range}`
}

export function weeklyLeaderboardDisplayCopy(period: WeeklyLeaderboardPeriod): {
  title: string
  subtitle: string
  isHistoricalPeriod: boolean
} {
  const subtitle = leaderboardPeriodSubtitle(period)
  switch (period.kind) {
    case "current_week":
      return {
        title: "Top Traders This Week",
        subtitle,
        isHistoricalPeriod: false,
      }
    case "previous_week":
      return {
        title: "Top Traders Last Week",
        subtitle,
        isHistoricalPeriod: true,
      }
    case "earlier_week":
      return {
        title: `Top Traders · ${formatLeaderboardPeriodRange(period.start, period.end)}`,
        subtitle,
        isHistoricalPeriod: true,
      }
    case "monthly": {
      const monthName = period.start.toLocaleDateString("en-US", {
        month: "long",
      })
      const year = period.start.getFullYear()
      const currentYear = new Date().getFullYear()
      const title =
        year === currentYear
          ? `Top Traders · ${monthName}`
          : `Top Traders · ${monthName} ${year}`
      return {
        title,
        subtitle,
        isHistoricalPeriod: true,
      }
    }
    case "yearly": {
      const year = period.start.getFullYear()
      return {
        title: `Top Traders · ${year}`,
        subtitle,
        isHistoricalPeriod: true,
      }
    }
  }
}
