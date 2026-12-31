"use client"

import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import type { ReactNode } from "react"
import DashboardWidgetEmptyState from "@/app/components/dashboard/DashboardWidgetEmptyState"
import {
  dashboardWidgetHeadingClass,
  dashboardWidgetSubtitleClass,
} from "@/app/components/dashboard/dashboardInsightStyles"
import { chartTooltipStyles } from "@/lib/chartTheme"
import { formatCurrency } from "@/lib/formatCurrency"
import { sessionCategoricalLabelClass } from "@/lib/categoricalAppearance"
import {
  DASHBOARD_SESSION_COLOR_FALLBACK,
  DASHBOARD_SESSION_COLORS,
  DASHBOARD_SESSION_DISPLAY_ORDER,
  dashboardSessionDisplayName,
  type DashboardSessionBucket,
} from "@/lib/dashboardSessionBuckets"
import {
  READABLE_LABEL_CLASS,
  READABLE_PRIMARY_CLASS,
} from "@/lib/readableTextStyles"
import ChartWhenSized from "@/app/components/dashboard/ChartWhenSized"

function formatNumber(value: number) {
  if (value === null || value === undefined) return "-"
  return value.toLocaleString()
}

export type SessionPiePoint = {
  name: string
  value: number
}

export type SessionBucketStats = {
  totalTrades: number
  wins: number
  totalPnL: number
}

export type SessionBuckets = Record<DashboardSessionBucket, SessionBucketStats>

export type DashboardSessionChartProps = {
  sessionPieData: SessionPiePoint[]
  sessionBuckets: SessionBuckets
  totalTrades?: number
  /**
   * Separate trees so mobile never mounts ResponsiveContainer and desktop
   * never mounts the fixed mobile pie.
   */
  variant?: "mobile" | "desktop"
  /** Drop outer card chrome when wrapped in a phone chart block. */
  embedded?: boolean
}

function sessionDisplayName(name: DashboardSessionBucket) {
  return dashboardSessionDisplayName(name)
}

function orderedSessionsWithTrades(sessionBuckets: SessionBuckets): DashboardSessionBucket[] {
  return DASHBOARD_SESSION_DISPLAY_ORDER.filter(
    (name) => (sessionBuckets[name]?.totalTrades ?? 0) > 0
  )
}

function pieDataForSessionsWithTrades(
  sessionBuckets: SessionBuckets,
  sessionPieData: SessionPiePoint[]
): SessionPiePoint[] {
  const active = orderedSessionsWithTrades(sessionBuckets)
  if (active.length === 0) return []
  return active.map((name) => {
    const piePoint = sessionPieData.find((entry) => entry.name === name)
    return {
      name,
      value: piePoint?.value ?? sessionBuckets[name].totalTrades,
    }
  })
}

function SessionPerformanceScopeEmpty({ className = "" }: { className?: string }) {
  return (
    <p
      className={`py-4 text-center text-sm text-[color:var(--tt-text-muted)] ${className}`.trim()}
    >
      No session-tagged trades match the current filters.
    </p>
  )
}

function winRate(stats: SessionBucketStats) {
  return stats.totalTrades ? (stats.wins / stats.totalTrades) * 100 : 0
}

function sessionPieCells(sessionPieData: SessionPiePoint[]) {
  return sessionPieData.map((entry) => (
    <Cell
      key={`cell-${entry.name}`}
      fill={
        DASHBOARD_SESSION_COLORS[entry.name as DashboardSessionBucket] ??
        DASHBOARD_SESSION_COLOR_FALLBACK
      }
    />
  ))
}

/** Mobile only: fixed-size pie — never uses ResponsiveContainer. */
function MobileFixedSessionPie({
  sessionPieData,
  size = 120,
}: {
  sessionPieData: SessionPiePoint[]
  size?: number
}) {
  const outerRadius = Math.round(size * 0.43)
  return (
    <PieChart width={size} height={size}>
      <Pie
        data={sessionPieData}
        dataKey="value"
        nameKey="name"
        cx="50%"
        cy="50%"
        outerRadius={outerRadius}
        label={false}
        labelLine={false}
      >
        {sessionPieCells(sessionPieData)}
      </Pie>
      <Tooltip {...chartTooltipStyles} />
    </PieChart>
  )
}

/** Desktop only: ResponsiveContainer sizing (unchanged from prior desktop). */
function DesktopSessionPie({
  sessionPieData,
  height,
  outerRadius,
  innerRadius = 0,
}: {
  sessionPieData: SessionPiePoint[]
  height: number
  outerRadius: number
  innerRadius?: number
}) {
  return (
    <ChartWhenSized height={height} className="w-full">
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie
          data={sessionPieData}
          dataKey="value"
          nameKey="name"
          cx="50%"
          cy="50%"
          innerRadius={innerRadius}
          outerRadius={outerRadius}
          label={false}
          labelLine={false}
        >
          {sessionPieCells(sessionPieData)}
        </Pie>
        <Tooltip {...chartTooltipStyles} />
      </PieChart>
    </ResponsiveContainer>
    </ChartWhenSized>
  )
}

const V2_SESSION_DONUT_SIZE = 192

function v2SessionDonutRadii(size: number) {
  const clamped = Math.max(72, Math.min(size, 240))
  return {
    size: clamped,
    outerRadius: Math.round(clamped * 0.427),
    innerRadius: Math.round(clamped * 0.26),
  }
}

function V2SessionDonut({
  sessionPieData,
  size = V2_SESSION_DONUT_SIZE,
}: {
  sessionPieData: SessionPiePoint[]
  size?: number
}) {
  const { size: chartSize, outerRadius, innerRadius } = v2SessionDonutRadii(size)
  return (
    <div
      className="tt-dash-v2-session-donut-wrap relative mx-auto aspect-square w-full max-w-full"
      style={{ width: chartSize, height: chartSize, maxHeight: chartSize }}
    >
      <ChartWhenSized height={chartSize} className="h-full w-full">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={sessionPieData}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={innerRadius}
              outerRadius={outerRadius}
              paddingAngle={1.5}
              label={false}
              labelLine={false}
            >
              {sessionPieCells(sessionPieData)}
            </Pie>
            <Tooltip {...chartTooltipStyles} />
          </PieChart>
        </ResponsiveContainer>
      </ChartWhenSized>
    </div>
  )
}

/** Desktop: 3 session cards in a row (unchanged). */
function SessionBreakdownCards({
  sessionBuckets,
}: {
  sessionBuckets: SessionBuckets
}) {
  const activeSessions = orderedSessionsWithTrades(sessionBuckets)
  if (activeSessions.length === 0) {
    return <SessionPerformanceScopeEmpty className="py-3" />
  }

  return (
    <div className="grid grid-cols-3 gap-1.5 lg:gap-3">
      {activeSessions.map((name) => {
        const s = sessionBuckets[name]
        const wr = winRate(s)
        return (
          <div
            key={name}
            className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-center text-[10px] lg:p-3 lg:text-sm"
          >
            <p
              className={`mb-1 font-semibold lg:mb-2 ${sessionCategoricalLabelClass(name)}`}
            >
              {name}
            </p>
            <p className={READABLE_PRIMARY_CLASS}>
              <span className={READABLE_LABEL_CLASS}>Trades:</span>{" "}
              {formatNumber(s.totalTrades)}
            </p>
            <p className={READABLE_PRIMARY_CLASS}>
              <span className={READABLE_LABEL_CLASS}>Win rate:</span>{" "}
              {wr.toFixed(1)}%
            </p>
            <p
              className={`mt-0.5 text-xs font-semibold tabular-nums lg:mt-1 lg:text-lg ${
                s.totalPnL >= 0
                  ? "text-[color:var(--tt-positive)]"
                  : "text-[color:var(--tt-negative)]"
              }`}
            >
              {formatCurrency(s.totalPnL)}
            </p>
          </div>
        )
      })}
    </div>
  )
}

type SessionDerived = {
  totalTrades: number
  totalPnL: number
  avgPnL: number
  bestSession: DashboardSessionBucket | null
  worstSession: DashboardSessionBucket | null
  bestWinSession: DashboardSessionBucket | null
  bestWinRate: number
}

function deriveSessionSummary(sessionBuckets: SessionBuckets): SessionDerived {
  let totalTrades = 0
  let totalPnL = 0
  let bestSession: DashboardSessionBucket | null = null
  let worstSession: DashboardSessionBucket | null = null
  let bestWinSession: DashboardSessionBucket | null = null
  let bestWinRate = -1

  for (const name of DASHBOARD_SESSION_DISPLAY_ORDER) {
    const s = sessionBuckets[name]
    if (!s) continue
    totalTrades += s.totalTrades
    totalPnL += s.totalPnL

    if (s.totalTrades > 0) {
      if (!bestSession || s.totalPnL > sessionBuckets[bestSession].totalPnL) {
        bestSession = name
      }
      if (!worstSession || s.totalPnL < sessionBuckets[worstSession].totalPnL) {
        worstSession = name
      }
      const wr = winRate(s)
      if (wr > bestWinRate) {
        bestWinRate = wr
        bestWinSession = name
      }
    }
  }

  return {
    totalTrades,
    totalPnL,
    avgPnL: totalTrades ? totalPnL / totalTrades : 0,
    bestSession,
    worstSession,
    bestWinSession,
    bestWinRate: bestWinRate < 0 ? 0 : bestWinRate,
  }
}

function formatSignedCurrency(value: number) {
  const formatted = formatCurrency(value)
  if (value > 0 && !formatted.startsWith("+")) return `+${formatted}`
  return formatted
}

function MobileStatCard({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2">
      <p className="mb-2 text-[9px] font-semibold uppercase tracking-wide text-gray-200">
        {title}
      </p>
      <div className="flex flex-col">{children}</div>
    </div>
  )
}

/** Compact session unit — name header, then value-first metric lines. */
function MobileSessionBlock({
  name,
  stats,
}: {
  name: DashboardSessionBucket
  stats: SessionBucketStats
}) {
  const wr = winRate(stats)
  return (
    <div className="border-b border-white/10 py-2 first:pt-0 last:border-b-0 last:pb-0">
      <div className="mb-1 flex min-w-0 items-center gap-1.5">
        <span
          className="h-1.5 w-1.5 shrink-0 rounded-full"
          style={{ backgroundColor: DASHBOARD_SESSION_COLORS[name] }}
          aria-hidden
        />
        <span
          className={`truncate text-[11px] font-semibold ${sessionCategoricalLabelClass(name)}`}
        >
          {sessionDisplayName(name)}
        </span>
      </div>
      <div className="space-y-0.5 pl-3">
        <p className="text-[11px] font-semibold tabular-nums leading-snug text-white">
          {formatNumber(stats.totalTrades)} Trades
        </p>
        <p className="text-[11px] font-semibold tabular-nums leading-snug text-white">
          {wr.toFixed(1)}% Win Rate
        </p>
        <p
          className={`text-[11px] font-semibold tabular-nums leading-snug ${
            stats.totalPnL >= 0
              ? "text-[color:var(--tt-positive)]"
              : "text-[color:var(--tt-negative)]"
          }`}
        >
          {formatSignedCurrency(stats.totalPnL)} P&amp;L
        </p>
      </div>
    </div>
  )
}

/**
 * Volume / Edge metric unit — stacked title → context → value.
 * Tight spacing inside the group; separators create hierarchy between groups.
 */
function MobileMetricUnit({
  title,
  context,
  value,
  valueClass,
  swatch,
}: {
  title: string
  context?: string | null
  value: string
  valueClass?: string
  swatch?: string
}) {
  return (
    <div className="border-b border-white/10 py-2 first:pt-0 last:border-b-0 last:pb-0">
      <div className="mb-0.5 flex min-w-0 items-center gap-1.5">
        {swatch ? (
          <span
            className="h-1.5 w-1.5 shrink-0 rounded-full"
            style={{ backgroundColor: swatch }}
            aria-hidden
          />
        ) : null}
        <p className="text-[10px] font-medium leading-snug text-gray-200">
          {title}
        </p>
      </div>
      <div className="space-y-0.5">
        {context ? (
          <p className="text-[11px] font-semibold leading-snug text-white">
            {context}
          </p>
        ) : null}
        <p
          className={`text-[11px] font-semibold tabular-nums leading-snug text-white ${valueClass ?? ""}`}
        >
          {value}
        </p>
      </div>
    </div>
  )
}

/**
 * Mobile: CSS Grid ~65/35. Fixed-size pie (no ResponsiveContainer).
 * Sessions stays solo; Volume + Edge share one denser supporting card.
 */
function MobileSessionSplitLayout({
  sessionPieData,
  sessionBuckets,
}: {
  sessionPieData: SessionPiePoint[]
  sessionBuckets: SessionBuckets
}) {
  const activeSessions = orderedSessionsWithTrades(sessionBuckets)
  const activePie = pieDataForSessionsWithTrades(sessionBuckets, sessionPieData)
  const summary = deriveSessionSummary(sessionBuckets)

  const volumeColumn = (
    <>
      <MobileMetricUnit
        title="Total Trades"
        value={formatNumber(summary.totalTrades)}
      />
      <MobileMetricUnit
        title="Best Session"
        context={
          summary.bestSession
            ? sessionDisplayName(summary.bestSession)
            : null
        }
        value={
          summary.bestSession
            ? formatSignedCurrency(
                sessionBuckets[summary.bestSession].totalPnL
              )
            : "—"
        }
        valueClass={
          summary.bestSession &&
          sessionBuckets[summary.bestSession].totalPnL >= 0
            ? "text-[color:var(--tt-positive)]"
            : summary.bestSession
              ? "text-[color:var(--tt-negative)]"
              : undefined
        }
        swatch={
          summary.bestSession
            ? DASHBOARD_SESSION_COLORS[summary.bestSession]
            : undefined
        }
      />
      <MobileMetricUnit
        title="Worst Session"
        context={
          summary.worstSession
            ? sessionDisplayName(summary.worstSession)
            : null
        }
        value={
          summary.worstSession
            ? formatSignedCurrency(
                sessionBuckets[summary.worstSession].totalPnL
              )
            : "—"
        }
        valueClass={
          summary.worstSession &&
          sessionBuckets[summary.worstSession].totalPnL >= 0
            ? "text-[color:var(--tt-positive)]"
            : summary.worstSession
              ? "text-[color:var(--tt-negative)]"
              : undefined
        }
        swatch={
          summary.worstSession
            ? DASHBOARD_SESSION_COLORS[summary.worstSession]
            : undefined
        }
      />
    </>
  )

  const edgeColumn = (
    <>
      <MobileMetricUnit
        title="Best Win %"
        context={
          summary.bestWinSession
            ? sessionDisplayName(summary.bestWinSession)
            : null
        }
        value={
          summary.bestWinSession
            ? `${summary.bestWinRate.toFixed(1)}%`
            : "—"
        }
        swatch={
          summary.bestWinSession
            ? DASHBOARD_SESSION_COLORS[summary.bestWinSession]
            : undefined
        }
      />
      <MobileMetricUnit
        title="Avg P&L"
        value={formatSignedCurrency(summary.avgPnL)}
        valueClass={
          summary.avgPnL >= 0
            ? "text-[color:var(--tt-positive)]"
            : "text-[color:var(--tt-negative)]"
        }
      />
      <MobileMetricUnit
        title="Total P&L"
        value={formatSignedCurrency(summary.totalPnL)}
        valueClass={
          summary.totalPnL >= 0
            ? "text-[color:var(--tt-positive)]"
            : "text-[color:var(--tt-negative)]"
        }
      />
    </>
  )

  if (activeSessions.length === 0) {
    return <SessionPerformanceScopeEmpty />
  }

  return (
    <div
      className="w-full"
      style={{
        display: "grid",
        gridTemplateColumns: "1.85fr 1fr",
        alignItems: "center",
        columnGap: "0.5rem",
      }}
    >
      <div className="flex min-w-0 flex-col gap-2">
        <MobileStatCard title="Sessions">
          {activeSessions.map((name) => (
            <MobileSessionBlock
              key={name}
              name={name}
              stats={sessionBuckets[name]}
            />
          ))}
        </MobileStatCard>

        <div className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-2">
          <div className="grid grid-cols-2 items-center gap-0">
            <div className="min-w-0 self-center pr-2">
              <p className="mb-2 text-[9px] font-semibold uppercase tracking-wide text-gray-200">
                Volume
              </p>
              <div className="flex flex-col">{volumeColumn}</div>
            </div>
            <div className="min-w-0 self-center border-l border-white/10 pl-2">
              <p className="mb-2 text-[9px] font-semibold uppercase tracking-wide text-gray-200">
                Edge
              </p>
              <div className="flex flex-col">{edgeColumn}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 items-center justify-center self-stretch">
        <MobileFixedSessionPie sessionPieData={activePie} size={120} />
      </div>
    </div>
  )
}

/**
 * Web V2 mosaic — native-style session donut (trade-count weighted) with legend.
 */
function SessionV2LegendRow({
  name,
  stats,
}: {
  name: DashboardSessionBucket
  stats: SessionBucketStats
}) {
  const wr = winRate(stats)
  return (
    <div className="tt-dash-v2-session-legend-row grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3">
      <div className="flex min-w-0 items-start gap-2">
        <span
          className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: DASHBOARD_SESSION_COLORS[name] }}
          aria-hidden
        />
        <div className="min-w-0">
          <p className="tt-dash-v2-session-legend-name truncate text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)]">
            {sessionDisplayName(name)}
          </p>
          <p className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-muted)]">
            {`${formatNumber(stats.totalTrades)} trades · ${wr.toFixed(1)}% win`}
          </p>
        </div>
      </div>
      <p
        className={`pt-0.5 text-right text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] tabular-nums ${
          stats.totalPnL >= 0
            ? "text-[color:var(--tt-positive)]"
            : "text-[color:var(--tt-negative)]"
        }`}
      >
        {formatSignedCurrency(stats.totalPnL)}
      </p>
    </div>
  )
}

export function DashboardSessionV2MosaicBody({
  sessionPieData,
  sessionBuckets,
  donutSize,
  layout = "default",
}: {
  sessionPieData: SessionPiePoint[]
  sessionBuckets: SessionBuckets
  /** Smaller donut for compact previews; defaults to dashboard V2 size. */
  donutSize?: number
  /** Stack donut above legend on narrow hosts (appearance preview). */
  layout?: "default" | "stacked"
}) {
  const activeSessions = orderedSessionsWithTrades(sessionBuckets)
  const pieSlices = pieDataForSessionsWithTrades(sessionBuckets, sessionPieData)
  const centerTrades = pieSlices.reduce((sum, entry) => sum + entry.value, 0)

  if (activeSessions.length === 0) {
    return <SessionPerformanceScopeEmpty />
  }

  const legend = (
    <div className="tt-dash-v2-session-native-legend flex min-w-0 flex-1 flex-col justify-center">
      <div className="space-y-0">
        {activeSessions.map((name) => (
          <SessionV2LegendRow
            key={name}
            name={name}
            stats={sessionBuckets[name]}
          />
        ))}
      </div>
    </div>
  )

  const donutBlock = (
    <div className="relative mx-auto w-full max-w-[12rem] shrink-0 self-center lg:mx-0">
      <V2SessionDonut sessionPieData={pieSlices} size={donutSize} />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <p className="text-[10px] font-medium uppercase tracking-wide text-[color:var(--tt-text-muted)]">
          Trades
        </p>
        <p className="text-base font-[number:var(--tt-weight-semibold)] tabular-nums text-[color:var(--tt-text)] md:text-lg">
          {formatNumber(centerTrades)}
        </p>
      </div>
    </div>
  )

  const layoutClass =
    layout === "stacked"
      ? "tt-dash-v2-session-native--stacked flex flex-col items-stretch gap-3"
      : "tt-dash-v2-session-native flex flex-col gap-3 lg:flex-row lg:items-center lg:gap-4"

  return (
    <div className={layoutClass}>
      {layout === "stacked" ? (
        <>
          {donutBlock}
          {legend}
        </>
      ) : (
        <>
          {legend}
          {donutBlock}
        </>
      )}
    </div>
  )
}

export default function DashboardSessionChart({
  sessionPieData,
  sessionBuckets,
  totalTrades = 0,
  variant = "desktop",
  embedded = false,
}: DashboardSessionChartProps) {
  const showEmpty = totalTrades === 0
  const isMobile = variant === "mobile"
  const activePie = pieDataForSessionsWithTrades(sessionBuckets, sessionPieData)
  const noSessionsInScope = !showEmpty && activePie.length === 0

  const DESKTOP_PIE_HEIGHT = 240
  const DESKTOP_PIE_RADIUS = 88

  return (
    <div
      className={
        embedded
          ? "w-full"
          : `flex h-full min-h-[260px] flex-col rounded-xl border border-white/10 bg-white/10 p-2.5 backdrop-blur-md lg:min-h-[300px] lg:p-4 ${
              isMobile ? "h-auto min-h-0 px-2 pb-1.5 pt-1.5" : ""
            }`
      }
    >
      {embedded ? null : (
        <h2
          className={`${dashboardWidgetHeadingClass} ${
            isMobile ? "mb-1" : ""
          }`}
        >
          Session Performance
        </h2>
      )}
      {showEmpty ? (
        <DashboardWidgetEmptyState
          variant="no-trades"
          showImportCsv
          className="py-5 lg:py-8"
        />
      ) : noSessionsInScope ? (
        <SessionPerformanceScopeEmpty className="py-5 lg:py-8" />
      ) : isMobile ? (
        <MobileSessionSplitLayout
          sessionPieData={sessionPieData}
          sessionBuckets={sessionBuckets}
        />
      ) : (
        <div className="flex flex-1 flex-col gap-4">
          <div className="flex min-h-[240px] flex-col">
            <p className={dashboardWidgetSubtitleClass}>Trades by Session</p>
            <div className="min-h-0 w-full flex-1 overflow-hidden">
              <DesktopSessionPie
                sessionPieData={activePie}
                height={DESKTOP_PIE_HEIGHT}
                outerRadius={DESKTOP_PIE_RADIUS}
              />
            </div>
          </div>
          <div className="flex flex-col">
            <p className={dashboardWidgetSubtitleClass}>Session breakdown</p>
            <SessionBreakdownCards sessionBuckets={sessionBuckets} />
          </div>
        </div>
      )}
    </div>
  )
}
