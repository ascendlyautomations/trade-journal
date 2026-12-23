import { dashboardScopeCivilDateBounds } from "./analytics/dashboardScopeDateBounds.ts"
import { tradeMatchesDashboardTimeFilter } from "./dashboardTradeDate.ts"
import type { PropfirmTrade } from "./propfirmMetrics.ts"
import type { PropFirmExpenseRecord } from "./propFirmExpenses.ts"
import type { PayoutHistoryItem } from "./payoutHistory.ts"
import { filterPropFirmExpenses } from "./propFirmExpenses.ts"

export type PropFirmAnalyticsTimeScope = {
  timeFilter: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
}

export const PROP_FIRM_DEFAULT_TIME_SCOPE: PropFirmAnalyticsTimeScope = {
  timeFilter: "all",
  selectedDate: "",
  customRangeStart: "",
  customRangeEnd: "",
}

/** Styled toolbar select — aligned with Withdrawals timeframe control. */
export const PROP_FIRM_TIMEFRAME_SELECT_OPTIONS = [
  { label: "All Time", value: "all" },
  { label: "Today", value: "daily" },
  { label: "This Week", value: "weekly" },
  { label: "This Month", value: "monthly" },
  { label: "Last 30 Days", value: "30d" },
  { label: "Last 90 Days", value: "90d" },
  { label: "This Year", value: "yearly" },
  { label: "Custom", value: "custom" },
] as const

export function propFirmTimeframeSelectValue(
  scope: PropFirmAnalyticsTimeScope
): string {
  if (
    scope.timeFilter === "custom" &&
    scope.customRangeStart.trim() &&
    scope.customRangeEnd.trim()
  ) {
    return "custom"
  }
  return scope.timeFilter.trim() || "all"
}

export function propFirmAnalyticsUsesTimeScope(scope: PropFirmAnalyticsTimeScope): boolean {
  return scope.timeFilter.trim() !== "all"
}

function civilBoundsForScope(
  scope: PropFirmAnalyticsTimeScope,
  now = new Date()
): { start: string; end: string } | null {
  if (scope.selectedDate.trim()) {
    const d = scope.selectedDate.trim()
    return { start: d, end: d }
  }
  return dashboardScopeCivilDateBounds({
    timeFilter: scope.timeFilter,
    customRangeStart: scope.customRangeStart,
    customRangeEnd: scope.customRangeEnd,
    selectedDate: scope.selectedDate,
    presetBundle: null,
  })
}

export function filterPropFirmTradesForTimeScope(
  trades: readonly PropfirmTrade[],
  scope: PropFirmAnalyticsTimeScope,
  now = new Date()
): PropfirmTrade[] {
  if (!propFirmAnalyticsUsesTimeScope(scope) && !scope.selectedDate.trim()) {
    return [...trades]
  }
  return trades.filter((trade) =>
    tradeMatchesDashboardTimeFilter(
      trade,
      scope.timeFilter,
      now,
      scope.customRangeStart,
      scope.customRangeEnd
    )
  )
}

export function filterPropFirmDailyRowsForTimeScope(
  dailyRows: ReadonlyArray<[string, number]>,
  scope: PropFirmAnalyticsTimeScope
): [string, number][] {
  const bounds = civilBoundsForScope(scope)
  if (!bounds) return [...dailyRows]
  const { start, end } = bounds
  return dailyRows.filter(([dayKey]) => dayKey >= start && dayKey <= end)
}

export function filterPropFirmExpensesForTimeScope(
  expenses: readonly PropFirmExpenseRecord[],
  scope: PropFirmAnalyticsTimeScope
): PropFirmExpenseRecord[] {
  const bounds = civilBoundsForScope(scope)
  if (!bounds) return [...expenses]
  return filterPropFirmExpenses([...expenses], {
    from: bounds.start,
    to: bounds.end,
  })
}

export function filterPropFirmPayoutsForTimeScope(
  items: readonly PayoutHistoryItem[],
  scope: PropFirmAnalyticsTimeScope
): PayoutHistoryItem[] {
  const bounds = civilBoundsForScope(scope)
  if (!bounds) return [...items]
  const { start, end } = bounds
  const startMs = Date.parse(`${start}T00:00:00.000Z`)
  const endMs = Date.parse(`${end}T23:59:59.999Z`)
  return items.filter((item) => {
    const civil =
      item.payoutDate?.trim() ||
      (Number.isFinite(item.dateMs)
        ? new Date(item.dateMs).toISOString().slice(0, 10)
        : "")
    if (/^\d{4}-\d{2}-\d{2}$/.test(civil)) {
      return civil >= start && civil <= end
    }
    if (Number.isFinite(item.dateMs)) {
      return item.dateMs >= startMs && item.dateMs <= endMs
    }
    return false
  })
}