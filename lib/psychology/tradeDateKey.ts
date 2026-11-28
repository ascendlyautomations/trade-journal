import { getDashboardTradingDayKey } from "../dashboardTradeDate.ts"
import type { DashboardTradeDateFields } from "../dashboardTradeDate.ts"

export type PsychologyTradeDateFields = DashboardTradeDateFields & {
  id?: string | number | null
}

/**
 * Dashboard-aligned futures trading day key (6 PM America/New_York rollover).
 * Shared by Dashboard, Psychology Analytics, daily check-in correlation, and AI coaches.
 */
export function psychologyTradeDateKey(
  trade: PsychologyTradeDateFields
): string {
  return getDashboardTradingDayKey(trade) ?? ""
}
