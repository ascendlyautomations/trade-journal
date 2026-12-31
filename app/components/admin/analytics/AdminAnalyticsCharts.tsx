"use client"

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { DailyCountPoint } from "@/lib/adminAnalytics"
import {
  chartAxisTick,
  chartBarFillCategorical,
  chartCartesianGridProps,
  chartStrokeAccent,
  chartStrokePositive,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import type { ProductDailyCountPoint } from "@/lib/adminProductAnalytics"
import { productActiveChartData } from "@/lib/adminProductAnalytics"

export const adminAnalyticsChartColors = {
  positive: chartStrokePositive,
  accent: chartStrokeAccent,
  categorical: chartBarFillCategorical(),
} as const

function sortSeriesPoints(points: DailyCountPoint[]): DailyCountPoint[] {
  return [...points].sort((a, b) => String(a.day).localeCompare(String(b.day)))
}

export function chartDataOrPlaceholder(points: DailyCountPoint[]): DailyCountPoint[] {
  const sorted = sortSeriesPoints(points)
  if (sorted.length) return sorted
  return [{ day: "—", count: 0 }]
}

export function AdminAnalyticsLineChartCard({
  title,
  data,
  color = adminAnalyticsChartColors.accent,
  subtitle,
}: {
  title: string
  data: DailyCountPoint[]
  color?: string
  subtitle?: string
}) {
  return (
    <div className="tt-admin-chart-card">
      <p className="tt-admin-chart-card__title">{title}</p>
      {subtitle ? <p className="tt-admin-chart-card__subtitle">{subtitle}</p> : null}
      <div className="tt-admin-chart-card__plot">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartDataOrPlaceholder(data)} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" {...chartCartesianGridProps} />
            <XAxis dataKey="day" {...chartAxisTick(11)} />
            <YAxis width={40} {...chartAxisTick(11)} allowDecimals={false} domain={[0, "auto"]} />
            <Tooltip
              {...chartTooltipStyles}
              formatter={(value) => [value, "count"]}
              labelFormatter={(label) => `Day ${label}`}
            />
            <Line type="monotone" dataKey="count" stroke={color} strokeWidth={2} dot={{ r: 3 }} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export function AdminProductActiveUsersChart({
  title,
  points,
  trackingStart,
}: {
  title: string
  points: ProductDailyCountPoint[]
  trackingStart: string | null
}) {
  const chartData = productActiveChartData(points)
  return (
    <div className="tt-admin-chart-card">
      <p className="tt-admin-chart-card__title">{title}</p>
      {trackingStart ? (
        <p className="tt-admin-chart-card__subtitle">
          Days before {trackingStart} UTC are not tracked (gaps, not zero).
        </p>
      ) : null}
      <div className="tt-admin-chart-card__plot">
        {chartData.length === 0 ? (
          <p className="flex h-full items-center justify-center text-sm text-[var(--tt-text-muted)]">—</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" {...chartCartesianGridProps} />
              <XAxis dataKey="day" {...chartAxisTick(11)} />
              <YAxis width={40} {...chartAxisTick(11)} allowDecimals={false} domain={[0, "auto"]} />
              <Tooltip
                {...chartTooltipStyles}
                formatter={(value) => [value, "count"]}
                labelFormatter={(label) => `Day ${label}`}
              />
              <Line
                type="monotone"
                dataKey="count"
                stroke={adminAnalyticsChartColors.accent}
                strokeWidth={2}
                dot={{ r: 3 }}
                connectNulls={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  )
}