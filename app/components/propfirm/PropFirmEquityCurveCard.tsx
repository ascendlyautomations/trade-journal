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
import {
  chartAxisTick,
  chartCartesianGridProps,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import {
  computePropfirmEquityCurveYDomain,
  computePropfirmEquityCurveYTicks,
  formatPropfirmUsd,
  type PropfirmEquityCurvePoint,
} from "@/lib/propfirmMetrics"
import {
  formatMobileWebChartAxisUsd,
  MOBILE_WEB_CHART,
} from "@/lib/mobileWebAnalytics"
import EmptyState from "@/app/components/ui/EmptyState"
import ChartWhenSized from "@/app/components/dashboard/ChartWhenSized"

function EquityPlot({
  data,
  height,
  yAxisWidth,
  tickSize,
  compactAxis,
  margin,
}: {
  data: PropfirmEquityCurvePoint[]
  height: number
  yAxisWidth: number
  tickSize: number
  compactAxis: boolean
  margin: { top: number; right: number; left: number; bottom: number }
}) {
  const values = data.map((point) => point.balance)
  const yAxisDomain = computePropfirmEquityCurveYDomain(values)
  const yAxisTicks = computePropfirmEquityCurveYTicks(yAxisDomain)

  return (
    <ChartWhenSized height={height} className="tt-propfirm-v2-equity-plot w-full min-w-0">
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={margin}>
          <CartesianGrid {...chartCartesianGridProps} strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            {...chartAxisTick(tickSize)}
            tickFormatter={(value) => {
              const label = String(value)
              if (label === "Start") return label
              const d = new Date(`${label}T12:00:00Z`)
              if (Number.isNaN(d.getTime())) return label
              return `${d.getUTCMonth() + 1}/${d.getUTCDate()}`
            }}
            interval="preserveStartEnd"
            minTickGap={compactAxis ? 28 : 20}
          />
          <YAxis
            {...chartAxisTick(tickSize)}
            tickFormatter={(value) =>
              compactAxis
                ? formatMobileWebChartAxisUsd(Number(value))
                : formatPropfirmUsd(Number(value))
            }
            width={yAxisWidth}
            domain={yAxisDomain}
            ticks={yAxisTicks}
            allowDataOverflow
          />
          <Tooltip
            formatter={(value, name) => {
              if (name === "Balance") {
                return [formatPropfirmUsd(Number(value)), "Balance"]
              }
              return [formatPropfirmUsd(Number(value)), "Day P&L"]
            }}
            labelFormatter={(label) => `Day: ${String(label)}`}
            {...chartTooltipStyles}
            contentStyle={{
              ...chartTooltipStyles.contentStyle,
              borderRadius: "10px",
            }}
            {...(compactAxis
              ? {
                  wrapperStyle: { maxWidth: 200, zIndex: 20 },
                  allowEscapeViewBox: { x: true, y: true },
                }
              : {})}
          />
          <Line
            type="monotone"
            dataKey="balance"
            name="Balance"
            stroke="var(--tt-positive, #22c55e)"
            strokeWidth={2.5}
            dot={data.length <= 12 ? { r: 3, fill: "var(--tt-positive, #22c55e)" } : false}
            activeDot={{ r: 5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartWhenSized>
  )
}

export default function PropFirmEquityCurveCard({
  data,
  compact,
}: {
  data: PropfirmEquityCurvePoint[]
  compact?: boolean
}) {
  return (
    <div className="tt-propfirm-v2-card p-3 md:p-4">
      <div className="mb-2 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="tt-propfirm-v2-section-title">Equity curve</h2>
          <p className="tt-propfirm-v2-muted mt-0.5 text-xs md:text-sm">
            Lifetime account balance progression by trading day
          </p>
        </div>
      </div>
      {data.length > 1 ? (
        <>
          <div className="md:hidden">
            <EquityPlot
              data={data}
              height={MOBILE_WEB_CHART.equityHeight}
              yAxisWidth={MOBILE_WEB_CHART.yAxisWidth}
              tickSize={MOBILE_WEB_CHART.tickSize}
              compactAxis
              margin={MOBILE_WEB_CHART.equityMargin}
            />
          </div>
          <div className="hidden md:block">
            <EquityPlot
              data={data}
              height={compact ? 240 : 280}
              yAxisWidth={72}
              tickSize={11}
              compactAxis={false}
              margin={{ top: 4, right: 12, left: 8, bottom: 10 }}
            />
          </div>
        </>
      ) : (
        <EmptyState
          title="Not enough data yet"
          description="Add more trades to unlock detailed analytics."
          className="border-0 bg-transparent py-8"
        />
      )}
    </div>
  )
}