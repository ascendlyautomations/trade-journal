import { resolveDashboardGearDefaults } from "@/lib/dashboardGearPrefs"
import {
  readScorecardLastScope,
  readScorecardSession,
  type ScorecardScopeFilters,
} from "./scorecardSessionStore.ts"

/** Initial scope: dashboard handoff → last scope → gear defaults (same as page hydration). */
export function resolveScorecardScopeFilters(): ScorecardScopeFilters {
  const snapshot = readScorecardSession()
  const lastScope = readScorecardLastScope()
  if (lastScope) return lastScope
  if (snapshot?.filters) return snapshot.filters
  const prefs = resolveDashboardGearDefaults()
  return {
    accountFilter: prefs.accountFilter,
    accountTypeFilter: prefs.accountTypeFilter,
    timeFilter: prefs.timeFilter,
    selectedDate: "",
    customRangeStart: "",
    customRangeEnd: "",
    showPublicOnly: prefs.showPublicOnly,
  }
}