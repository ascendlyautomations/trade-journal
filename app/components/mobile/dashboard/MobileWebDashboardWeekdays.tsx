"use client"

import DashboardWeekdayHeatmap from "@/app/components/dashboard/charts/DashboardWeekdayHeatmap"
import type {
  DashboardChartBarPoint,
  WeekdayHeatmapSummary,
} from "@/lib/analytics/dashboardChartBuckets"

type MobileWebDashboardWeekdaysProps = {
  heatmap: WeekdayHeatmapSummary
  onSelectBar?: (point: DashboardChartBarPoint) => void
}

export default function MobileWebDashboardWeekdays({
  heatmap,
  onSelectBar,
}: MobileWebDashboardWeekdaysProps) {
  return (
    <DashboardWeekdayHeatmap
      points={heatmap.points}
      hasActivity={heatmap.hasActivity}
      bestLabel={heatmap.bestLabel}
      worstLabel={heatmap.worstLabel}
      onSelectBar={onSelectBar}
    />
  )
}