import { loadDashboardGearPrefs } from "@/lib/dashboardGearPrefs"
import { DASHBOARD_DEFAULT_TIME_FILTER } from "@/lib/dashboardInitialTimeframe"

export const PSYCHOLOGY_ANALYTICS_SCOPE_PREFS_KEY = "tradetrax_psychology_analytics_scope_v1"

export type PsychologyAnalyticsScopePrefs = {
  timeFilter: string
  hasUserSelectedTimeframe?: boolean
  accountFilter: string
  accountTypeFilter: string
  showPublicOnly: boolean
  customRangeStart?: string
  customRangeEnd?: string
  selectedDate?: string
}

export function loadPsychologyAnalyticsScopePrefs():
  | PsychologyAnalyticsScopePrefs
  | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(PSYCHOLOGY_ANALYTICS_SCOPE_PREFS_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as PsychologyAnalyticsScopePrefs
    return parsed && typeof parsed === "object" ? parsed : null
  } catch {
    return null
  }
}

export function savePsychologyAnalyticsScopePrefs(
  prefs: PsychologyAnalyticsScopePrefs
): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(PSYCHOLOGY_ANALYTICS_SCOPE_PREFS_KEY, JSON.stringify(prefs))
  } catch {
    /* ignore */
  }
}

/** Seeds psychology filters from dashboard once; does not write dashboard prefs. */
export function initialPsychologyAnalyticsScopePrefs(): PsychologyAnalyticsScopePrefs {
  const psychology = loadPsychologyAnalyticsScopePrefs()
  if (psychology) return psychology
  const dashboard = loadDashboardGearPrefs()
  return {
    timeFilter: dashboard?.timeFilter ?? DASHBOARD_DEFAULT_TIME_FILTER,
    hasUserSelectedTimeframe: dashboard?.hasUserSelectedTimeframe,
    accountFilter: dashboard?.accountFilter ?? "all",
    accountTypeFilter: dashboard?.accountTypeFilter ?? "all",
    showPublicOnly: dashboard?.showPublicOnly ?? false,
  }
}