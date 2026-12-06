import { dashboardTimeFilterToV3Preset } from "./dashboardTimeFilterToV3Preset.ts"
import type { AnalyticsDashboardPresetBundleV1 } from "../backendV2/analyticsDashboardV3Contracts.ts"

/** Civil date bounds (YYYY-MM-DD) for dashboard / daily-range RPCs. */
export function dashboardScopeCivilDateBounds(input: {
  timeFilter: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate: string
  presetBundle?: Pick<AnalyticsDashboardPresetBundleV1, "start" | "end"> | null
}): { start: string; end: string } | null {
  if (input.timeFilter === "custom") {
    const start = input.customRangeStart.trim()
    const end = input.customRangeEnd.trim()
    if (!start || !end) return null
    return { start, end }
  }
  if (input.selectedDate.trim()) {
    const d = input.selectedDate.trim()
    return { start: d, end: d }
  }
  if (input.presetBundle?.start && input.presetBundle?.end) {
    return { start: input.presetBundle.start, end: input.presetBundle.end }
  }
  return null
}

export function dashboardScopeUsesCustomWindow(input: {
  timeFilter: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate: string
  accountTypeFilter: string
  accountFilter: string
  showPublicOnly: boolean
}): boolean {
  if (input.showPublicOnly) return false
  if (input.timeFilter === "custom") return Boolean(input.customRangeStart && input.customRangeEnd)
  if (input.selectedDate.trim()) return true
  if (input.accountTypeFilter !== "all") return true
  if (
    input.accountFilter.startsWith("copy:") ||
    input.accountFilter === "copy_all" ||
    input.accountFilter.startsWith("copy_group:")
  ) {
    return true
  }
  return false
}

export function dashboardV3PresetKey(timeFilter: string): string {
  return dashboardTimeFilterToV3Preset(timeFilter)
}