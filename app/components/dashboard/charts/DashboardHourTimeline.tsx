"use client"

import { useCallback, useLayoutEffect, useRef, useState } from "react"
import type { DashboardChartBarPoint } from "@/lib/analytics/dashboardChartBuckets"
import type { TradingHoursHeatmapSummary } from "@/lib/analytics/dashboardChartBuckets"
import { formatCurrency } from "@/lib/formatCurrency"
import {
  mobileWebHourAxisLabel,
  mobileWebHourClockLabel,
} from "@/lib/mobileWebDashboardAnalytics"
import DashboardChartBarInspectTooltip from "./DashboardChartBarInspectTooltip"
import {
  chartTimelineBarHeight,
  DASHBOARD_CHART_ACTIVITY_EPSILON,
} from "./dashboardChartVisualUtils"
import { deriveHourSupportStats } from "./dashboardHourSupportStats"

type Props = {
  summary: TradingHoursHeatmapSummary
  onSelectBar?: (point: DashboardChartBarPoint) => void
  plotHeight?: number
  className?: string
  /** Web V2 mosaic: larger plot + stats grid; omits duplicate best/worst header lines. */
  layout?: "default" | "v2-mosaic"
}

function HourStatCell({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className="rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] px-2 py-1.5">
      <p className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
        {label}
      </p>
      <p
        className={`mt-0.5 text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] tabular-nums leading-snug ${tone ?? "text-[color:var(--tt-text)]"}`}
      >
        {value}
      </p>
    </div>
  )
}

export default function DashboardHourTimeline({
  summary,
  onSelectBar,
  plotHeight,
  className = "",
  layout = "default",
}: Props) {
  const isV2 = layout === "v2-mosaic"
  const defaultPlotHeight = isV2 ? 112 : 96

  const { points, hasHourActivity, bestHour, worstHour, bestPnL, worstPnL, peakHour, peakPnL } =
    summary
  const support = deriveHourSupportStats(points)

  const [inspectIndex, setInspectIndex] = useState<number | null>(null)
  const plotRef = useRef<HTMLDivElement>(null)
  const plotHostRef = useRef<HTMLDivElement>(null)
  const [measuredPlotHeight, setMeasuredPlotHeight] = useState(defaultPlotHeight)

  useLayoutEffect(() => {
    if (!isV2) return
    const el = plotHostRef.current
    if (!el) return
    const measure = () => {
      const next = Math.floor(el.getBoundingClientRect().height)
      if (next > 0) {
        setMeasuredPlotHeight(Math.min(152, Math.max(96, next)))
      }
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [isV2])

  const resolvedPlotHeight = plotHeight ?? (isV2 ? measuredPlotHeight : defaultPlotHeight)

  const maxAbs = Math.max(1, ...points.map((p) => Math.abs(p.value)))

  const resolveIndexFromClientX = useCallback(
    (clientX: number) => {
      const el = plotRef.current
      if (!el || points.length === 0) return null
      const rect = el.getBoundingClientRect()
      const x = clientX - rect.left
      if (x < 0 || x > rect.width) return null
      const slot = rect.width / points.length
      return Math.min(points.length - 1, Math.max(0, Math.floor(x / slot)))
    },
    [points.length]
  )

  if (!hasHourActivity) {
    return (
      <p className="py-2 text-sm text-[color:var(--tt-text-muted)]">
        Add entry times to see hourly performance.
      </p>
    )
  }

  const peakLabel =
    peakHour != null ? mobileWebHourClockLabel(peakHour) : null

  const bestLine =
    bestHour != null
      ? `${mobileWebHourClockLabel(bestHour)} · ${formatCurrency(bestPnL ?? points[bestHour]?.value ?? 0)}`
      : "—"
  const worstLine =
    worstHour != null
      ? `${mobileWebHourClockLabel(worstHour)} · ${formatCurrency(worstPnL ?? points[worstHour]?.value ?? 0)}`
      : "—"
  const mostTradedLine =
    support.mostTradedHour != null
      ? `${mobileWebHourClockLabel(support.mostTradedHour)} · ${support.mostTradedCount} trades`
      : "—"
  const activeHoursLine = `${support.activeHourCount} of 24`

  const peakDistinct =
    peakHour != null &&
    (peakHour !== bestHour ||
      Math.abs(peakPnL ?? 0) !== Math.abs(bestPnL ?? points[bestHour ?? -1]?.value ?? 0))

  return (
    <div
      className={`flex flex-col gap-2.5 ${isV2 ? "tt-dash-v2-hour-timeline" : ""} ${className}`}
    >
      {!isV2 ? (
        <>
          <div>
            <p className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
              Peak hour
            </p>
            <p
              className={`mt-0.5 text-base font-semibold tabular-nums md:text-lg ${
                (peakPnL ?? 0) >= 0
                  ? "text-[color:var(--tt-positive)]"
                  : (peakPnL ?? 0) < 0
                    ? "text-[color:var(--tt-negative)]"
                    : "text-[color:var(--tt-text)]"
              }`}
            >
              {peakLabel ?? "—"} · {formatCurrency(peakPnL ?? 0)}
            </p>
          </div>

          {(bestHour != null || worstHour != null) && (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[length:var(--tt-font-caption)] md:text-[length:var(--tt-font-body)]">
              {bestHour != null ? (
                <span className="text-[color:var(--tt-positive)]">
                  Best {mobileWebHourClockLabel(bestHour)} ·{" "}
                  {formatCurrency(bestPnL ?? points[bestHour]?.value ?? 0)}
                </span>
              ) : null}
              {worstHour != null && worstHour !== bestHour ? (
                <span className="text-[color:var(--tt-negative)]">
                  Worst {mobileWebHourClockLabel(worstHour)} ·{" "}
                  {formatCurrency(worstPnL ?? points[worstHour]?.value ?? 0)}
                </span>
              ) : null}
            </div>
          )}
        </>
      ) : null}

      <div
        ref={isV2 ? plotHostRef : undefined}
        className={isV2 ? "tt-dash-v2-hour-plot-host relative" : "relative"}
      >
        <div
          ref={plotRef}
          className={`flex items-end gap-[3px] ${isV2 ? "tt-dash-v2-hour-plot" : ""}`}
          style={isV2 ? undefined : { height: resolvedPlotHeight }}
          onMouseLeave={() => setInspectIndex(null)}
          onMouseMove={(e) => setInspectIndex(resolveIndexFromClientX(e.clientX))}
          onTouchStart={(e) => {
            const t = e.touches[0]
            if (t) setInspectIndex(resolveIndexFromClientX(t.clientX))
          }}
          onTouchMove={(e) => {
            const t = e.touches[0]
            if (t) setInspectIndex(resolveIndexFromClientX(t.clientX))
          }}
          onTouchEnd={() => setInspectIndex(null)}
        >
          {points.map((point, index) => {
            const inactive =
              Math.abs(point.value) < DASHBOARD_CHART_ACTIVITY_EPSILON
            const height = chartTimelineBarHeight(point.value, maxAbs, resolvedPlotHeight)
            const fill = inactive
              ? "var(--tt-cat-heatmap-inactive-fill)"
              : point.value >= 0
                ? "var(--tt-positive)"
                : "var(--tt-negative)"
            const opacity = inactive
              ? 1
              : 0.35 +
                (chartTimelineBarHeight(point.value, maxAbs, resolvedPlotHeight) /
                  resolvedPlotHeight) *
                  0.55
            const clickable = point.tradeCount > 0

            return (
              <button
                key={point.id}
                type="button"
                disabled={!clickable}
                className={`min-w-0 flex-1 rounded-t-[3px] border-0 p-0 ${
                  clickable ? "cursor-pointer" : "cursor-default"
                } ${
                  inspectIndex === index
                    ? "ring-1 ring-[color:var(--tt-ring)]"
                    : ""
                }`}
                style={{
                  height,
                  backgroundColor: inactive
                    ? fill
                    : `color-mix(in srgb, ${fill} ${Math.round(opacity * 100)}%, transparent)`,
                }}
                onClick={() => {
                  if (clickable && onSelectBar) onSelectBar(point)
                }}
                aria-label={`${mobileWebHourClockLabel(point.hourET ?? index)}, ${formatCurrency(point.value)}`}
              />
            )
          })}
        </div>

        {inspectIndex != null && points[inspectIndex]?.tradeCount ? (
          <div className="absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 -translate-y-full pb-1 md:block">
            <DashboardChartBarInspectTooltip
              title={mobileWebHourClockLabel(points[inspectIndex].hourET ?? inspectIndex)}
              value={points[inspectIndex].value}
              tradeCount={points[inspectIndex].tradeCount}
              winRate={points[inspectIndex].winRate}
            />
          </div>
        ) : null}
      </div>

      <div className="flex shrink-0 justify-between text-[length:var(--tt-font-caption)] font-medium text-[color:var(--tt-text-secondary)]">
        <span>{mobileWebHourAxisLabel(0)}</span>
        <span>{mobileWebHourAxisLabel(6)}</span>
        <span>{mobileWebHourAxisLabel(12)}</span>
        <span>{mobileWebHourAxisLabel(18)}</span>
        <span>{mobileWebHourAxisLabel(23)}</span>
      </div>

      {isV2 && peakDistinct && peakLabel ? (
        <p className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
          Peak magnitude (|P&amp;L|): {peakLabel} · {formatCurrency(peakPnL ?? 0)}
        </p>
      ) : null}

      {isV2 ? (
        <div className="tt-dash-v2-hour-stats-grid">
          <HourStatCell
            label="Best hour"
            value={bestLine}
            tone={
              bestHour != null && (bestPnL ?? 0) >= 0
                ? "text-[color:var(--tt-positive)]"
                : bestHour != null
                  ? "text-[color:var(--tt-negative)]"
                  : undefined
            }
          />
          <HourStatCell
            label="Worst hour"
            value={worstLine}
            tone={
              worstHour != null && (worstPnL ?? 0) < 0
                ? "text-[color:var(--tt-negative)]"
                : worstHour != null
                  ? "text-[color:var(--tt-text)]"
                  : undefined
            }
          />
          <HourStatCell label="Most traded" value={mostTradedLine} />
          <HourStatCell label="Active hours" value={activeHoursLine} />
        </div>
      ) : null}
    </div>
  )
}