const STORAGE_KEY = "tt.dashboard.chartDrilldown.v1"

export type DashboardChartDrilldownScope = {
  accountFilter: string
  accountTypeFilter: string
  timeframe: string
  selectedDate: string
  customRangeStart: string
  customRangeEnd: string
  showPublicOnly: boolean
}

export type DashboardChartDrilldownSeed = {
  scope: DashboardChartDrilldownScope
  /** Human label for UI, e.g. "Mon" or "10 AM ET". */
  bucketLabel: string
  /** Calendar weekday 1=Sun … 7=Sat. */
  futuresWeekdayCalendar?: number
  /** Eastern entry hour 0–23. */
  entryHourET?: number
}

export function writeDashboardChartDrilldown(
  seed: DashboardChartDrilldownSeed
): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(seed))
  } catch {
    /* ignore quota */
  }
}

export function peekDashboardChartDrilldown():
  | DashboardChartDrilldownSeed
  | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw) as DashboardChartDrilldownSeed
  } catch {
    return null
  }
}

export function consumeDashboardChartDrilldown():
  | DashboardChartDrilldownSeed
  | null {
  const value = peekDashboardChartDrilldown()
  if (!value) return null
  clearDashboardChartDrilldown()
  return value
}

export function clearDashboardChartDrilldown(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}