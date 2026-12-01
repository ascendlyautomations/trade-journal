import type {
  DashboardChartDrilldownScope,
  DashboardChartDrilldownSeed,
} from "./dashboardChartDrilldownStore.ts"

/** Returns true when active trades scope still matches the drilldown handoff scope. */
export function dashboardChartDrilldownScopeMatches(
  seed: DashboardChartDrilldownSeed,
  current: DashboardChartDrilldownScope
): boolean {
  const s = seed.scope
  return (
    s.accountFilter === current.accountFilter &&
    s.accountTypeFilter === current.accountTypeFilter &&
    s.timeframe === current.timeframe &&
    s.selectedDate === current.selectedDate &&
    s.customRangeStart === current.customRangeStart &&
    s.customRangeEnd === current.customRangeEnd &&
    s.showPublicOnly === current.showPublicOnly
  )
}

export function currentTradesChartDrilldownScope(input: {
  accountFilter: string
  accountTypeFilter: string
  timeframe: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  showPublicOnly: boolean
}): DashboardChartDrilldownScope {
  return {
    accountFilter: input.accountFilter,
    accountTypeFilter: input.accountTypeFilter,
    timeframe: input.timeframe,
    selectedDate: input.selectedDate,
    customRangeStart: input.customRangeStart,
    customRangeEnd: input.customRangeEnd,
    showPublicOnly: input.showPublicOnly,
  }
}