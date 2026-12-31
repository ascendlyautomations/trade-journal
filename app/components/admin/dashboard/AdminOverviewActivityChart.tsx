"use client"

import { useMemo } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import type { AdminAnalyticsBundle } from "@/lib/adminAnalytics"
import {
  formatOverviewChartDayLabel,
  mergeAdminOverviewChartSeries,
} from "@/lib/adminDashboardChart"
import {
  chartAxisTick,
  chartCartesianGridProps,
  chartStrokeAccent,
  chartStrokePositive,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import { AdminDashboardSection } from "@/app/components/admin/dashboard/AdminDashboardSection"

export function AdminOverviewActivityChart({
  bundle,
  loading,
  error,
}: {
  bundle: AdminAnalyticsBundle | null
  loading: boolean
  error: string | null
}) {
  const chartData = useMemo(() => {
    if (!bundle) return []
    return mergeAdminOverviewChartSeries(
      bundle.series.usersPerDay,
      bundle.series.tradesPerDay,
      bundle.series.postsPerDay
    ).map((row) => ({
      ...row,
      label: formatOverviewChartDayLabel(row.day),
    }))
  }, [bundle])

  const seriesDays = bundle?.seriesDays ?? 14

  return (
    <AdminDashboardSection
      title="Platform activity"
      meta={`Last ${seriesDays} UTC days · registrations, trades logged, feed posts`}
      href="/admin/analytics"
      linkLabel="Platform Analytics"
    >
      {loading ? (
        <p className="tt-admin-dash-message">Loading activity series…</p>
      ) : error ? (
        <p className="tt-admin-dash-message tt-admin-dash-message--error">{error}</p>
      ) : chartData.length === 0 ? (
        <p className="tt-admin-dash-message">No activity series returned for this window.</p>
      ) : (
        <div className="tt-admin-dash-chart">
          <div className="tt-admin-dash-chart__legend" aria-hidden>
            <span className="tt-admin-dash-chart__legend-item">
              <span
                className="tt-admin-dash-chart__swatch"
                style={{ background: chartStrokeAccent }}
              />
              Registrations
            </span>
            <span className="tt-admin-dash-chart__legend-item">
              <span
                className="tt-admin-dash-chart__swatch"
                style={{ background: chartStrokePositive }}
              />
              Trades logged
            </span>
            <span className="tt-admin-dash-chart__legend-item">
              <span
                className="tt-admin-dash-chart__swatch"
                style={{ background: "var(--tt-text-muted)" }}
              />
              Feed posts
            </span>
          </div>
          <div className="tt-admin-dash-chart__plot">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" {...chartCartesianGridProps} />
                <XAxis dataKey="label" tickMargin={6} {...chartAxisTick(10)} />
                <YAxis width={36} {...chartAxisTick(10)} allowDecimals={false} domain={[0, "auto"]} />
                <Tooltip
                  {...chartTooltipStyles}
                  labelFormatter={(_, payload) => {
                    const row = payload?.[0]?.payload as { day?: string } | undefined
                    return row?.day ? `UTC ${row.day}` : ""
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="registrations"
                  name="Registrations"
                  stroke={chartStrokeAccent}
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="trades"
                  name="Trades logged"
                  stroke={chartStrokePositive}
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="posts"
                  name="Feed posts"
                  stroke="var(--tt-text-muted)"
                  strokeWidth={1.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </AdminDashboardSection>
  )
}