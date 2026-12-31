"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts"
import DashboardWidgetEmptyState from "@/app/components/dashboard/DashboardWidgetEmptyState"
import {
  chartAxisTick,
  chartCartesianGridProps,
  chartReferenceNegativeLabelFill,
  chartStrokeAccent,
  chartStrokeEquity,
  chartStrokeNegative,
  chartStrokePositive,
  chartTooltipStyles,
} from "@/lib/chartTheme"
import { READABLE_SECONDARY_CLASS } from "@/lib/readableTextStyles"
import { formatDashboardChartTooltipLabel } from "@/lib/formatEST"
import { formatCurrency } from "@/lib/formatCurrency"
import { formatProfitFactor } from "@/lib/formatDisplay"
import ChartWhenSized from "@/app/components/dashboard/ChartWhenSized"
import {
  formatMobileWebChartAxisUsd,
  MOBILE_WEB_CHART,
} from "@/lib/mobileWebAnalytics"
import { SlidersHorizontal } from "lucide-react"

export type EquityChartPoint = {
  date: string
  equity: number
  drawdownFloor?: number | null
}

export type DashboardEquityCurveProps = {
  data: EquityChartPoint[]
  variant: "mobile" | "desktop" | "hero"
  isPro?: boolean
  profitFactor?: number | null
  currentStreak?: number
  avgDay?: number
  consistency?: number
  totalTrades?: number
  /** Hero header context. Desktop terminal only. */
  timeframeLabel?: string
  /** @deprecated Flat reference — prefer `drawdownFloor` series on chart points. */
  drawdownLimitLineY?: number | null
  /** Live single-account balance curve (not cumulative P&L). */
  equityCurveUsesAccountBalance?: boolean
  /** Render personal drawdown floor from `drawdownFloor` on each point. */
  showPersonalDrawdownFloor?: boolean
  /** Phone web: show drawdown floor settings control on the chart. */
  showDrawdownSettingsButton?: boolean
  onOpenDrawdownSettings?: () => void
  /** V2 hero card: no duplicate heading; fixed plot height (no ResizeObserver fill). */
  v2HeroEmbed?: boolean
}

const DRAWDOWN_LIMIT_LINE_LABEL = "Max Drawdown Limit"
const DRAWDOWN_FLOOR_LINE_LABEL = "Drawdown Floor"

function formatEquityTooltipValue(value: unknown): string {
  const n = Number(value)
  if (!Number.isFinite(n)) return "—"
  return n < 0
    ? `-$${Math.abs(n).toLocaleString()}`
    : `$${n.toLocaleString()}`
}

function equityTooltipFormatter(value: unknown, name: unknown): [string, string] {
  const key = String(name ?? "")
  const label =
    key === "drawdownFloor" ? DRAWDOWN_FLOOR_LINE_LABEL : "Equity"
  return [formatEquityTooltipValue(value), label]
}

function DrawdownLimitReferenceLine({ y }: { y: number }) {
  return (
    <ReferenceLine
      y={y}
      stroke={chartStrokeNegative}
      strokeDasharray="6 4"
      strokeWidth={1.5}
      ifOverflow="extendDomain"
      label={{
        value: DRAWDOWN_LIMIT_LINE_LABEL,
        position: "insideTopRight",
        fill: chartReferenceNegativeLabelFill,
        fontSize: 10,
      }}
    />
  )
}

function ChartEmptyState() {
  return (
    <DashboardWidgetEmptyState
      variant="no-trades"
      showImportCsv
      className="py-8"
    />
  )
}

/** V2 hero shell: bounded flex child; pixel height for Recharts (avoids width/height -1). */
function V2HeroEquityPlot({
  children,
}: {
  children: (height: number) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const rect = el.getBoundingClientRect()
      if (rect.width > 0 && rect.height > 0) {
        setHeight(Math.floor(rect.height))
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div ref={ref} className="h-full w-full min-h-0 flex-1">
      {height > 0 ? children(height) : null}
    </div>
  )
}

/** Hero equity plot fills the performance column height (ResizeObserver-driven). */
function HeroEquityPlot({
  children,
}: {
  children: (height: number) => ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState(0)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => {
      const next = Math.floor(el.getBoundingClientRect().height)
      if (next > 0) setHeight(next)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      ref={ref}
      className="tt-dash-equity-plot tt-dash-equity-plot--hero w-full min-h-0 rounded-lg bg-black/20"
    >
      {height > 0 ? children(height) : null}
    </div>
  )
}

export default function DashboardEquityCurve({
  data,
  variant,
  isPro = true,
  profitFactor = 0,
  currentStreak = 0,
  avgDay = 0,
  consistency = 0,
  totalTrades = 0,
  timeframeLabel,
  drawdownLimitLineY = null,
  equityCurveUsesAccountBalance = false,
  showPersonalDrawdownFloor = false,
  showDrawdownSettingsButton = false,
  onOpenDrawdownSettings,
  v2HeroEmbed = false,
}: DashboardEquityCurveProps) {
  const showEmpty =
    data.length === 0 ||
    (!equityCurveUsesAccountBalance && totalTrades === 0)
  const showDrawdownLimitLine =
    !showPersonalDrawdownFloor &&
    drawdownLimitLineY != null &&
    Number.isFinite(drawdownLimitLineY)
  const showFloorSeries =
    showPersonalDrawdownFloor &&
    data.some(
      (point) =>
        point.drawdownFloor != null && Number.isFinite(point.drawdownFloor)
    )

  if (variant === "mobile") {
    return (
      <div className="relative w-full min-w-0 overflow-hidden lg:hidden">
        {showDrawdownSettingsButton && onOpenDrawdownSettings ? (
          <button
            type="button"
            onClick={onOpenDrawdownSettings}
            aria-label="Equity curve settings"
            className="absolute right-0 top-0 z-10 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text)] lg:hidden"
          >
            <SlidersHorizontal className="h-4 w-4" strokeWidth={2} aria-hidden />
          </button>
        ) : null}
        <div
          data-tt-tour-target="dashboardPerformance"
          data-tt-tour-spotlight="large"
          className="w-full min-h-[200px]"
        >
        {showEmpty ? (
          <ChartEmptyState />
        ) : (
        <div
          className="w-full min-w-0"
          style={{ height: MOBILE_WEB_CHART.equityHeight }}
        >
          {/* Fixed frame so Recharts mounts reliably on phone; ChartWhenSized can leave a zero box before measure. */}
          <ResponsiveContainer width="100%" height="100%">
            <LineChart
              data={data}
              margin={MOBILE_WEB_CHART.equityMargin}
            >
              <CartesianGrid {...chartCartesianGridProps} />
              <XAxis
                dataKey="date"
                {...chartAxisTick(MOBILE_WEB_CHART.tickSize)}
                tickFormatter={(value) => {
                  const d = new Date(String(value))
                  if (Number.isNaN(d.getTime())) return String(value).slice(0, 10)
                  return `${d.getMonth() + 1}/${d.getDate()}`
                }}
                interval="preserveStartEnd"
                minTickGap={28}
                height={22}
              />
              <YAxis
                {...chartAxisTick(MOBILE_WEB_CHART.tickSize)}
                width={MOBILE_WEB_CHART.yAxisWidth}
                tickFormatter={(value) => formatMobileWebChartAxisUsd(Number(value))}
              />
              <Tooltip
                formatter={equityTooltipFormatter}
                labelFormatter={(label) => formatDashboardChartTooltipLabel(label)}
                {...chartTooltipStyles}
                wrapperStyle={{ maxWidth: 200, zIndex: 20 }}
                allowEscapeViewBox={{ x: true, y: true }}
              />
              <Line
                type="monotone"
                dataKey="equity"
                name="equity"
                stroke={chartStrokePositive}
                strokeWidth={2}
                dot={
                  data.length === 1
                    ? { r: 3, fill: chartStrokePositive, strokeWidth: 0 }
                    : false
                }
              />
              {showFloorSeries ? (
                <Line
                  type="monotone"
                  dataKey="drawdownFloor"
                  name="drawdownFloor"
                  stroke={chartStrokeNegative}
                  strokeDasharray="6 4"
                  strokeWidth={1.5}
                  dot={
                    data.length === 1
                      ? { r: 3, fill: chartStrokeNegative, strokeWidth: 0 }
                      : false
                  }
                  connectNulls
                />
              ) : null}
              {showDrawdownLimitLine ? (
                <DrawdownLimitReferenceLine y={drawdownLimitLineY} />
              ) : null}
            </LineChart>
          </ResponsiveContainer>
        </div>
        )}
        </div>
      </div>
    )
  }

  if (variant === "hero") {
    const heroAxisTick = v2HeroEmbed ? 12 : 11

    const heroLineChart = (height: number | `${number}%`) => (
      <ResponsiveContainer width="100%" height={height}>
        <LineChart
          data={data}
          margin={
            v2HeroEmbed
              ? { top: 12, right: 12, left: 4, bottom: 28 }
              : { top: 16, right: 12, left: 4, bottom: 8 }
          }
        >
          <CartesianGrid {...chartCartesianGridProps} vertical={false} />
          <XAxis
            dataKey="date"
            {...chartAxisTick(heroAxisTick)}
            tickFormatter={(value) => {
              const d = new Date(String(value))
              if (Number.isNaN(d.getTime())) return String(value).slice(0, 10)
              return `${d.getMonth() + 1}/${d.getDate()}`
            }}
            interval="preserveStartEnd"
            minTickGap={28}
            axisLine={false}
            tickLine={false}
            {...(v2HeroEmbed
              ? {
                  angle: -20,
                  textAnchor: "end" as const,
                  height: 34,
                }
              : {})}
          />
          <YAxis
            {...chartAxisTick(heroAxisTick)}
            width={56}
            axisLine={false}
            tickLine={false}
            tickFormatter={(value) =>
              Number(value) < 0
                ? `-$${Math.abs(Number(value)).toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}`
                : `$${Number(value).toLocaleString(undefined, {
                    maximumFractionDigits: 0,
                  })}`
            }
          />
          <Tooltip
            formatter={equityTooltipFormatter}
            labelFormatter={(label) =>
              formatDashboardChartTooltipLabel(label)
            }
            {...chartTooltipStyles}
          />
          <Line
            type="monotone"
            dataKey="equity"
            name="equity"
            stroke={chartStrokeEquity}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 3, strokeWidth: 0 }}
          />
          {showFloorSeries ? (
            <Line
              type="monotone"
              dataKey="drawdownFloor"
              name="drawdownFloor"
              stroke={chartStrokeNegative}
              strokeDasharray="6 4"
              strokeWidth={1.5}
              dot={false}
              connectNulls
            />
          ) : null}
          {showDrawdownLimitLine ? (
            <DrawdownLimitReferenceLine y={drawdownLimitLineY} />
          ) : null}
        </LineChart>
      </ResponsiveContainer>
    )

    const heroChart = showEmpty ? (
      <ChartEmptyState />
    ) : v2HeroEmbed ? (
      <div className="tt-dash-v2-hero-equity-plot">
        <V2HeroEquityPlot>
          {(plotHeight) => heroLineChart(plotHeight)}
        </V2HeroEquityPlot>
      </div>
    ) : (
      <HeroEquityPlot>
        {(plotHeight) => heroLineChart(plotHeight)}
      </HeroEquityPlot>
    )

    if (v2HeroEmbed) {
      return (
        <div
          data-tt-tour-target="dashboardPerformance"
          data-tt-tour-spotlight="large"
          className="h-full min-h-0 w-full flex-1"
        >
          {heroChart}
        </div>
      )
    }

    return (
      <div className="flex h-full min-h-0 flex-col">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="tt-dash-section-title">Equity Curve</h2>
          <p className="tt-dash-section-subtitle">
            {[
              "Futures day, 6 PM ET",
              timeframeLabel,
              `${totalTrades.toLocaleString()} ${totalTrades === 1 ? "trade" : "trades"}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
        <div
          data-tt-tour-target="dashboardPerformance"
          data-tt-tour-spotlight="large"
          className="flex min-h-0 w-full flex-1 flex-col"
        >
          {heroChart}
        </div>
      </div>
    )
  }

  return (
    <div className="hidden lg:block overflow-visible rounded-xl border border-white/10 bg-white/10 p-3 lg:p-4 backdrop-blur-md">
      <h2 className="tt-dash-section-title mb-3 text-sm lg:text-base">
        Equity Curve
      </h2>

      <div
        data-tt-tour-target="dashboardPerformance"
        data-tt-tour-spotlight="large"
        className="w-full min-h-[200px]"
      >
      {showEmpty ? (
        <ChartEmptyState />
      ) : (
      <>
      <ChartWhenSized height={300} className="w-full">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart
            data={data}
            margin={{ top: 10, right: 20, left: 20, bottom: 20 }}
          >
            <CartesianGrid {...chartCartesianGridProps} />
            <XAxis
              dataKey="date"
              {...chartAxisTick(12)}
              tickFormatter={(value) => {
                const d = new Date(String(value))
                if (Number.isNaN(d.getTime())) return String(value).slice(0, 10)
                return `${d.getMonth() + 1}/${d.getDate()}`
              }}
              interval="preserveStartEnd"
              minTickGap={24}
              angle={-25}
              textAnchor="end"
              height={48}
            />
            <YAxis
              {...chartAxisTick(12)}
              tickFormatter={(value) =>
                Number(value) < 0
                  ? `-$${Math.abs(Number(value)).toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}`
                  : `$${Number(value).toLocaleString(undefined, {
                      minimumFractionDigits: 0,
                      maximumFractionDigits: 0,
                    })}`
              }
            />
            <Tooltip
              formatter={equityTooltipFormatter}
              labelFormatter={(label) =>
                formatDashboardChartTooltipLabel(label)
              }
              {...chartTooltipStyles}
            />
            <Legend
              wrapperStyle={{ paddingTop: 8 }}
              formatter={(value) => (
                <span className={`text-xs ${READABLE_SECONDARY_CLASS}`}>
                  {String(value) === "drawdownFloor"
                    ? DRAWDOWN_FLOOR_LINE_LABEL
                    : "Equity"}
                </span>
              )}
            />
            <Line
              type="monotone"
              dataKey="equity"
              name="equity"
              stroke={chartStrokePositive}
              strokeWidth={2}
              dot={false}
            />
            {showFloorSeries ? (
              <Line
                type="monotone"
                dataKey="drawdownFloor"
                name="drawdownFloor"
                stroke={chartStrokeNegative}
                strokeDasharray="6 4"
                strokeWidth={1.5}
                dot={false}
                connectNulls
              />
            ) : null}
            {showDrawdownLimitLine ? (
              <DrawdownLimitReferenceLine y={drawdownLimitLineY} />
            ) : null}
          </LineChart>
        </ResponsiveContainer>
      </ChartWhenSized>

      {isPro ? (
      <div className="flex flex-wrap gap-3 mt-4">
        <div
          className={`px-3 py-2 rounded-lg border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] text-sm font-medium tabular-nums text-[color:var(--tt-text)] backdrop-blur-md transition-all duration-200 hover:scale-[1.03] ${
            profitFactor == null ? "text-[color:var(--tt-text-muted)]" : ""
          }`}
        >
          Profit Factor: {formatProfitFactor(profitFactor)}
        </div>

        <div
          className={`px-3 py-2 rounded-lg text-sm font-medium backdrop-blur-md transition-all duration-200 hover:scale-[1.03] ${
            currentStreak > 0
              ? "tt-v2-fin-pill--pos"
              : "tt-v2-fin-pill--neg"
          }`}
        >
          Streak:{" "}
          {currentStreak > 0
            ? `${currentStreak} Wins`
            : `${Math.abs(currentStreak)} Losses`}
        </div>

        <div
          className={`px-3 py-2 rounded-lg text-sm font-medium backdrop-blur-md transition-all duration-200 hover:scale-[1.03] ${
            avgDay > 0
              ? "tt-v2-fin-pill--pos"
              : avgDay < 0
                ? "tt-v2-fin-pill--neg"
                : "text-[color:var(--tt-text-secondary)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)]"
          }`}
        >
          Avg Day: {formatCurrency(avgDay)}
        </div>

        <div
          className={`px-3 py-2 rounded-lg text-sm font-medium backdrop-blur-md transition-all duration-200 hover:scale-[1.03] ${
            consistency >= 60
              ? "tt-v2-fin-pill--pos"
              : consistency >= 30
                ? "text-[color:var(--tt-warning)] bg-[color:var(--tt-warning-soft)] border border-[color:color-mix(in_srgb,var(--tt-warning)_35%,transparent)]"
                : "tt-v2-fin-pill--neg"
          }`}
        >
          Consistency: {consistency.toFixed(0)}%
        </div>
      </div>
      ) : null}
      </>
      )}
      </div>
    </div>
  )
}
