/** Map web dashboard timeFilter → Analytics V3 preset key (iOS DashboardAnalyticsMapper). */
export function dashboardTimeFilterToV3Preset(timeFilter: string): string {
  switch (timeFilter) {
    case "7d":
      return "d7"
    case "30d":
      return "d30"
    case "90d":
      return "d90"
    case "1y":
    case "ytd":
      return "ytd"
    case "all":
      return "all"
    default:
      return "d30"
  }
}

export function isCopyTradingAccountFilter(accountFilter: string): boolean {
  return (
    accountFilter.startsWith("copy:") ||
    accountFilter === "copy_all" ||
    accountFilter.startsWith("copy_group:")
  )
}