"use client"

import { useSyncExternalStore } from "react"
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts"
import ChartWhenSized from "@/app/components/dashboard/ChartWhenSized"
import {
  chartCartesianGridProps,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import { READABLE_CHART_TICK } from "@/lib/readableTextStyles"
import { DEFAULT_WEB_APPEARANCE } from "@/lib/webAppearance"
import {
  readActiveWebAppearance,
  subscribeActiveWebAppearance,
} from "@/lib/webAppearance/subscribeWebAppearance"

export type ProfileEquityPoint = {
  index: number
  equity: number
}

type ProfileEquityLineChartProps = {
  data: ProfileEquityPoint[]
  narrow: boolean
}

export default function ProfileEquityLineChart({
  data,
  narrow,
}: ProfileEquityLineChartProps) {
  const appearance = useSyncExternalStore(
    subscribeActiveWebAppearance,
    readActiveWebAppearance,
    () => DEFAULT_WEB_APPEARANCE,
  )

  const chartHeight = narrow ? 280 : 256

  return (
    <ChartWhenSized height={chartHeight} className="h-full w-full min-h-0 min-w-0">
      <ResponsiveContainer width="100%" height={chartHeight}>
      <LineChart
        key={appearance}
        data={data}
        margin={
          narrow
            ? { top: 12, right: 8, left: 4, bottom: 12 }
            : { top: 8, right: 16, left: 12, bottom: 8 }
        }
      >
        <CartesianGrid {...chartCartesianGridProps} />
        <XAxis dataKey="index" hide />
        <YAxis
          width={narrow ? 50 : undefined}
          tickCount={narrow ? 5 : 7}
          axisLine={{
            stroke: "var(--tt-chart-grid)",
          }}
          tickLine={{
            stroke: "var(--tt-chart-grid)",
          }}
          tick={{
            fill: READABLE_CHART_TICK,
            fontSize: narrow ? 10 : 12,
          }}
          tickFormatter={(value) => {
            const n = Number(value)
            if (!Number.isFinite(n)) return "$0"
            if (n < 0) {
              return `-$${Math.abs(n).toLocaleString(undefined, {
                maximumFractionDigits: 2,
              })}`
            }
            return `$${n.toLocaleString(undefined, {
              maximumFractionDigits: 2,
            })}`
          }}
        />
        <Tooltip
          {...chartTooltipStyles}
          contentStyle={{
            ...chartTooltipStyles.contentStyle,
            borderRadius: "0.5rem",
          }}
          formatter={(value) => {
            const n = Number(value)
            if (!Number.isFinite(n)) return ["$0", "Equity"]
            const formatted =
              n < 0
                ? `-$${Math.abs(n).toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
                : `$${n.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`
            return [formatted, "Equity"]
          }}
        />
        <Line
          type="monotone"
          dataKey="equity"
          stroke="var(--tt-positive, #22c55e)"
          strokeWidth={narrow ? 2.5 : 2}
          dot={false}
        />
      </LineChart>
      </ResponsiveContainer>
    </ChartWhenSized>
  )
}
