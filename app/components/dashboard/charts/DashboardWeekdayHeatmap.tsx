"use client"

import { useCallback, useRef, useState } from "react"
import type { DashboardChartBarPoint } from "@/lib/analytics/dashboardChartBuckets"
import { formatCurrency } from "@/lib/formatCurrency"
import DashboardChartBarInspectTooltip from "./DashboardChartBarInspectTooltip"
import {
  chartBarOpacity,
  DASHBOARD_CHART_ACTIVITY_EPSILON,
  readHeatmapMixFloor,
} from "./dashboardChartVisualUtils"

type Props = {
  points: DashboardChartBarPoint[]
  hasActivity: boolean
  bestLabel: string | null
  worstLabel: string | null
  onSelectBar?: (point: DashboardChartBarPoint) => void
  /** Show compact signed values under cells on desktop. */
  showInlineValues?: boolean
  className?: string
}

export default function DashboardWeekdayHeatmap({
  points,
  hasActivity,
  bestLabel,
  worstLabel,
  onSelectBar,
  showInlineValues = false,
  className = "",
}: Props) {
  const [inspectIndex, setInspectIndex] = useState<number | null>(null)
  const plotRef = useRef<HTMLDivElement>(null)

  const maxAbs = Math.max(
    1,
    ...points.map((point) => Math.abs(point.value))
  )
  const heatmapMixFloor = readHeatmapMixFloor()

  const resolveIndexFromClientX = useCallback(
    (clientX: number) => {
      const el = plotRef.current
      if (!el || points.length === 0) return null
      const rect = el.getBoundingClientRect()
      const x = clientX - rect.left
      if (x < 0 || x > rect.width) return null
      const slot = rect.width / points.length
      const index = Math.min(points.length - 1, Math.max(0, Math.floor(x / slot)))
      return index
    },
    [points.length]
  )

  if (!hasActivity) {
    return (
      <p className="py-2 text-sm text-[color:var(--tt-text-muted)]">
        Complete a few more trades to unlock your weekday heatmap.
      </p>
    )
  }

  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      {bestLabel || worstLabel ? (
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[length:var(--tt-font-caption)] md:text-[length:var(--tt-font-body)]">
          {bestLabel ? (
            <span className="text-[color:var(--tt-positive)]">
              Best {bestLabel} ·{" "}
              {formatCurrency(
                points.find((p) => p.label === bestLabel)?.value ?? 0
              )}
            </span>
          ) : null}
          {worstLabel ? (
            <span className="text-[color:var(--tt-negative)]">
              Worst {worstLabel} ·{" "}
              {formatCurrency(
                points.find((p) => p.label === worstLabel)?.value ?? 0
              )}
            </span>
          ) : null}
        </div>
      ) : null}

      <div className="relative">
        <div
          ref={plotRef}
          className="tt-dash-weekday-heatmap-plot grid grid-cols-7 gap-1.5 md:gap-2"
          onMouseLeave={() => setInspectIndex(null)}
          onMouseMove={(e) => {
            const index = resolveIndexFromClientX(e.clientX)
            setInspectIndex(index)
          }}
          onTouchStart={(e) => {
            const touch = e.touches[0]
            if (!touch) return
            setInspectIndex(resolveIndexFromClientX(touch.clientX))
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0]
            if (!touch) return
            setInspectIndex(resolveIndexFromClientX(touch.clientX))
          }}
          onTouchEnd={() => setInspectIndex(null)}
        >
          {points.map((point, index) => {
            const isBest = point.label === bestLabel
            const isWorst = point.label === worstLabel
            const opacity = chartBarOpacity(point.value, maxAbs)
            const inactive = Math.abs(point.value) < DASHBOARD_CHART_ACTIVITY_EPSILON
            const fill = inactive
              ? "var(--tt-cat-heatmap-inactive-fill)"
              : `color-mix(in srgb, ${
                  point.value >= 0
                    ? "var(--tt-positive)"
                    : "var(--tt-negative)"
                } ${Math.round(Math.max(opacity, heatmapMixFloor) * 100)}%, var(--tt-surface-nested))`

            const clickable = !inactive && point.tradeCount > 0

            return (
              <button
                key={point.id}
                type="button"
                disabled={!clickable}
                className={`flex min-w-0 flex-col items-stretch gap-1.5 border-0 bg-transparent p-0 ${
                  clickable
                    ? "cursor-pointer"
                    : "cursor-default"
                }`}
                onClick={() => {
                  if (clickable && onSelectBar) onSelectBar(point)
                }}
                aria-label={`${point.label}, ${formatCurrency(point.value)}, ${point.tradeCount} trades`}
              >
                <span
                  className={`tt-dash-weekday-heatmap-cell flex aspect-square w-full max-h-[3.5rem] items-center justify-center rounded-[var(--tt-radius-md)] md:max-h-[3.75rem] ${
                    isBest || isWorst
                      ? "ring-1 ring-[color:color-mix(in_srgb,var(--tt-text)_45%,transparent)]"
                      : ""
                  } ${
                    inspectIndex === index
                      ? "ring-1 ring-[color:var(--tt-ring)]"
                      : ""
                  }`}
                  style={{ backgroundColor: fill }}
                >
                  <span className="text-[length:var(--tt-font-caption)] font-bold text-[color:var(--tt-text)]">
                    {inactive ? "·" : point.value >= 0 ? "+" : "−"}
                  </span>
                </span>
                <span className="text-center text-[length:var(--tt-font-caption)] font-medium text-[color:var(--tt-text-secondary)]">
                  {point.label}
                </span>
                {showInlineValues && !inactive ? (
                  <span
                    className={`hidden text-[length:var(--tt-font-caption)] font-semibold tabular-nums md:block ${
                      point.value >= 0
                        ? "text-[color:var(--tt-positive)]"
                        : "text-[color:var(--tt-negative)]"
                    }`}
                  >
                    {formatCurrency(point.value)}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        {inspectIndex != null && points[inspectIndex] ? (
          <div className="absolute left-1/2 top-0 z-10 hidden -translate-x-1/2 -translate-y-full pb-1 md:block">
            <DashboardChartBarInspectTooltip
              title={points[inspectIndex].label}
              value={points[inspectIndex].value}
              tradeCount={points[inspectIndex].tradeCount}
              winRate={points[inspectIndex].winRate}
            />
          </div>
        ) : null}
      </div>

      <p className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
        Futures day rolls at 6 PM Eastern from entry time.
      </p>
    </div>
  )
}