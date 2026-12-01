"use client"

import DashboardHourTimeline from "@/app/components/dashboard/charts/DashboardHourTimeline"
import type {
  DashboardChartBarPoint,
  TradingHoursHeatmapSummary,
} from "@/lib/analytics/dashboardChartBuckets"

type MobileWebDashboardHourTimelineProps = {
  summary: TradingHoursHeatmapSummary | null
  onSelectBar?: (point: DashboardChartBarPoint) => void
}

export default function MobileWebDashboardHourTimeline({
  summary,
  onSelectBar,
}: MobileWebDashboardHourTimelineProps) {
  if (!summary) return null
  return (
    <DashboardHourTimeline
      summary={summary}
      plotHeight={112}
      onSelectBar={onSelectBar}
    />
  )
}