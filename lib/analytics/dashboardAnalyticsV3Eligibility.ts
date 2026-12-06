import { isBackendV2Enabled } from "../backendV2/flags.ts"
import { isCopyTradingAccountFilter } from "./dashboardTimeFilterToV3Preset.ts"
import { dashboardScopeUsesCustomWindow } from "./dashboardScopeDateBounds.ts"

export type DashboardV3EligibilityInput = {
  userId?: string | null
  accountFilter: string
  accountTypeFilter: string
  timeFilter: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  showPublicOnly: boolean
  isDemo?: boolean
}

/** When true, authoritative V3 RPCs own KPI/chart metrics; legacy must not load analyticsHistory. */
export function dashboardAnalyticsV3Eligible(
  input: DashboardV3EligibilityInput
): boolean {
  if (!isBackendV2Enabled("dashboardAnalyticsV3")) return false
  if (input.isDemo || !input.userId?.trim()) return false
  if (input.showPublicOnly) return false
  if (input.timeFilter === "custom" && (!input.customRangeStart || !input.customRangeEnd)) {
    return false
  }
  return true
}

/** Skip narrow analytics-history journal SELECT when RPC-backed dashboard metrics are active. */
export function dashboardSkipAnalyticsHistory(
  input: DashboardV3EligibilityInput
): boolean {
  return dashboardAnalyticsV3Eligible(input)
}

/** KPI overlay from bootstrap + daily range (no per-trade analytics history). */
export function dashboardAnalyticsV3KpiOverlayEligible(
  input: DashboardV3EligibilityInput
): boolean {
  return dashboardAnalyticsV3Eligible(input)
}

/** Scope needs daily-range RPC composition (custom window, account mode, copy groups). */
export function dashboardNeedsDailyRangeScope(input: DashboardV3EligibilityInput): boolean {
  if (!dashboardAnalyticsV3Eligible(input)) return false
  return dashboardScopeUsesCustomWindow({
    timeFilter: input.timeFilter,
    customRangeStart: input.customRangeStart,
    customRangeEnd: input.customRangeEnd,
    selectedDate: input.selectedDate,
    accountTypeFilter: input.accountTypeFilter,
    accountFilter: input.accountFilter,
    showPublicOnly: input.showPublicOnly,
  })
}

/** Legacy trade rows still required (public-only scope, trade-list-backed widgets). */
export function dashboardNeedsLegacyTradeRows(input: DashboardV3EligibilityInput): boolean {
  if (!isBackendV2Enabled("dashboardAnalyticsV3")) return true
  if (input.isDemo || !input.userId?.trim()) return true
  return input.showPublicOnly
}

export type CalendarV2EligibilityInput = {
  userId?: string | null
  accountFilter: string
  isDemo?: boolean
}

export function calendarAnalyticsV2Eligible(
  input: CalendarV2EligibilityInput
): boolean {
  if (!isBackendV2Enabled("calendarAnalyticsV2")) return false
  if (input.isDemo || !input.userId?.trim()) return false
  return true
}

export { isCopyTradingAccountFilter }