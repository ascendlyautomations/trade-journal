/**
 * Legacy (client-side) dashboard analytics must not treat a partial trade cache
 * as complete history for scopes that include the full journal.
 */

export function legacyDashboardScopeRequiresCompleteHistory(input: {
  timeFilter: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate?: string
}): boolean {
  if (input.selectedDate?.trim()) return false
  if (input.timeFilter === "all") return true
  if (input.timeFilter === "custom") {
    return Boolean(
      input.customRangeStart.trim() && input.customRangeEnd.trim()
    )
  }
  return false
}

export function shouldBlockLegacyDashboardMetrics(input: {
  dashboardAnalyticsV3Eligible: boolean
  scopeRequiresCompleteHistory: boolean
  analyticsHistoryComplete: boolean
}): boolean {
  if (input.dashboardAnalyticsV3Eligible) return false
  if (!input.scopeRequiresCompleteHistory) return false
  return !input.analyticsHistoryComplete
}