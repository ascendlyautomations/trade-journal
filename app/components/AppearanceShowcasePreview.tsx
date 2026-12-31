"use client"

import type { EquityChartPoint } from "@/app/components/dashboard/DashboardEquityCurve"
import DashboardEquityCurve from "@/app/components/dashboard/DashboardEquityCurve"
import {
  DashboardSessionV2MosaicBody,
  type SessionBuckets,
  type SessionPiePoint,
} from "@/app/components/dashboard/DashboardSessionChart"
import DashboardWeekdayHeatmap from "@/app/components/dashboard/charts/DashboardWeekdayHeatmap"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import Button from "@/app/components/ui/Button"
import type { WeekdayHeatmapSummary } from "@/lib/analytics/dashboardChartBuckets"
import { createEmptySessionBuckets } from "@/lib/dashboardSessionBuckets"
import { formatCurrency } from "@/lib/formatCurrency"
import { formatProfitFactor, formatRR } from "@/lib/formatDisplay"
import { metricStatisticValueClass } from "@/lib/financialPresentation"
import { FILTER_TOOLBAR_GHOST_BUTTON_CLASS } from "@/lib/filterBarChrome"
import {
  dashV2Card,
  dashV2Label,
  dashV2SectionTitle,
  dashV2SignedPnlClass,
} from "@/app/components/dashboard/v2/dashboardV2Styles"
import "@/app/(app)/dashboard/dashboardV2Canvas.css"
import "@/app/components/appearanceShowcasePreview.css"

const FILTER_CHIPS = ["7D", "30D", "90D", "YTD"] as const

const SAMPLE_TOTAL_PNL = 12_480
const SAMPLE_TOTAL_TRADES = 42
const SAMPLE_WIN_RATE = 61.9
const SAMPLE_PROFIT_FACTOR = 1.84
const SAMPLE_EXPECTANCY = 296.5
const SAMPLE_AVG_RR = 1.65
const SAMPLE_AVG_WIN = 842
const SAMPLE_AVG_LOSS = -428
const SAMPLE_TIMEFRAME_LABEL = "Last 30 days · Futures day, 6 PM ET"

/** Cumulative net P&L curve — ends at {@link SAMPLE_TOTAL_PNL} (matches hero KPI). */
function buildSampleEquityCurve(totalPnl: number): EquityChartPoint[] {
  const deltas = [
    420, -180, 680, 320, -240, 890, 560, -120, 1_100, 780, -90, 1_520, 640, -310, 920, 480,
    1_240, -200, 890, 610,
  ]
  const runningSum = deltas.reduce((sum, value) => sum + value, 0)
  deltas[deltas.length - 1] += totalPnl - runningSum

  const dates = [
    "2025-11-04",
    "2025-11-06",
    "2025-11-08",
    "2025-11-11",
    "2025-11-13",
    "2025-11-15",
    "2025-11-18",
    "2025-11-20",
    "2025-11-22",
    "2025-11-25",
    "2025-11-27",
    "2025-11-29",
    "2025-12-02",
    "2025-12-04",
    "2025-12-06",
    "2025-12-09",
    "2025-12-11",
    "2025-12-13",
    "2025-12-16",
    "2025-12-18",
  ]

  let equity = 0
  return dates.map((date, index) => {
    equity += deltas[index] ?? 0
    return { date, equity }
  })
}

const SAMPLE_EQUITY = buildSampleEquityCurve(SAMPLE_TOTAL_PNL)

const SAMPLE_WEEKDAY_HEATMAP: WeekdayHeatmapSummary = {
  hasActivity: true,
  bestLabel: "Thu",
  worstLabel: "Tue",
  points: [
    { id: "mon", label: "Mon", value: 1_840, tradeCount: 9, winRate: 66.7 },
    { id: "tue", label: "Tue", value: -620, tradeCount: 7, winRate: 42.9 },
    { id: "wed", label: "Wed", value: 980, tradeCount: 6, winRate: 58.3 },
    { id: "thu", label: "Thu", value: 2_240, tradeCount: 8, winRate: 72.5 },
    { id: "fri", label: "Fri", value: -340, tradeCount: 6, winRate: 50 },
    { id: "sat", label: "Sat", value: 0, tradeCount: 0, winRate: null },
    { id: "sun", label: "Sun", value: 0, tradeCount: 0, winRate: null },
  ],
}

function buildSessionPreview(): {
  sessionBuckets: SessionBuckets
  sessionPieData: SessionPiePoint[]
} {
  const sessionBuckets = createEmptySessionBuckets()
  sessionBuckets.London = { totalTrades: 18, wins: 11, totalPnL: 2_840 }
  sessionBuckets.Asia = { totalTrades: 12, wins: 7, totalPnL: -420 }
  sessionBuckets["NY AM"] = { totalTrades: 8, wins: 5, totalPnL: 960 }
  sessionBuckets["NY PM"] = { totalTrades: 4, wins: 2, totalPnL: 180 }

  const sessionPieData: SessionPiePoint[] = Object.entries(sessionBuckets)
    .filter(([, stats]) => stats.totalTrades > 0)
    .map(([name, stats]) => ({ name, value: stats.totalTrades }))

  return { sessionBuckets, sessionPieData }
}

const { sessionBuckets: SAMPLE_SESSION_BUCKETS, sessionPieData: SAMPLE_SESSION_PIE } =
  buildSessionPreview()

function ShowcasePrimaryMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className="flex flex-col gap-0.5 rounded-[var(--tt-radius-md)] bg-[color:var(--tt-surface-nested)] px-2.5 py-1.5">
      <span className={dashV2Label}>{label}</span>
      <span
        className={`tt-dash-v2-metric-primary tt-showcase-metric-primary ${
          tone ?? metricStatisticValueClass()
        }`}
      >
        {value}
      </span>
    </div>
  )
}

function ShowcaseDetailMetric({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone?: string
}) {
  return (
    <div className="tt-dash-v2-perf-detail-item">
      <span className={dashV2Label}>{label}</span>
      <span
        className={`text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)] tabular-nums ${tone ?? "text-[color:var(--tt-text)]"}`}
      >
        {value}
      </span>
    </div>
  )
}

export default function AppearanceShowcasePreview() {
  return (
    <div
      className="tt-showcase-root min-w-0"
      data-tt-appearance-showcase=""
      data-tt-dashboard-v2=""
    >
      <nav className="tt-showcase-subnav" aria-hidden>
        {(["Dashboard", "Journal", "Trades"] as const).map((label) => (
          <button
            key={label}
            type="button"
            tabIndex={-1}
            className={`tt-showcase-subnav-item${
              label === "Dashboard" ? " tt-showcase-subnav-item--active" : ""
            }`}
          >
            {label}
          </button>
        ))}
        <span className="tt-showcase-accent-secondary-badge">Pro</span>
      </nav>

      <div className="tt-showcase-toolbar" role="presentation" aria-hidden>
        <div className="tt-showcase-filter-row">
          {FILTER_CHIPS.map((chip) => (
            <button
              key={chip}
              type="button"
              tabIndex={-1}
              className={`${FILTER_TOOLBAR_GHOST_BUTTON_CLASS}${
                chip === "30D" ? " tt-dash-selected" : ""
              }`}
            >
              {chip}
            </button>
          ))}
        </div>
        <div className="tt-showcase-toolbar-actions">
          <input
            type="search"
            readOnly
            tabIndex={-1}
            value=""
            placeholder="Search symbol…"
            className="tt-showcase-preview-input"
            aria-hidden
          />
          <Button variant="secondary" size="sm" tabIndex={-1}>
            Import CSV
          </Button>
          <button type="button" tabIndex={-1} className="tt-showcase-btn-accent-secondary">
            Export
          </button>
          <Button variant="primary" size="sm" tabIndex={-1}>
            Add Trade
          </Button>
        </div>
      </div>

      <div className="tt-showcase-status-row" aria-hidden>
        <span className="tt-showcase-status-badge tt-showcase-status-badge--positive">
          +2.4R win
        </span>
        <span className="tt-showcase-status-badge tt-showcase-status-badge--negative">
          −1R loss
        </span>
        <span className="tt-showcase-status-badge tt-showcase-status-badge--neutral">
          No trade
        </span>
      </div>

      <div className="tt-dash-v2-hero-grid tt-showcase-hero-grid">
        <section
          className={`tt-dash-v2-equity-card tt-showcase-equity-card ${dashV2Card} flex min-h-0 flex-col`}
        >
          <div className="min-w-0">
            <p className={dashV2SectionTitle}>Net P&amp;L</p>
            <SignedFinancialText
              value={SAMPLE_TOTAL_PNL}
              className="tt-v2-metric text-[length:var(--tt-font-kpi,1.375rem)] font-[number:var(--tt-weight-semibold)]"
            />
            <p className={`mt-0.5 ${dashV2Label}`}>{SAMPLE_TIMEFRAME_LABEL}</p>
          </div>
          <div className="tt-dash-v2-equity-plot-wrap tt-showcase-equity-plot mt-2 w-full min-h-0 flex-1">
            <DashboardEquityCurve
              variant="hero"
              v2HeroEmbed
              data={SAMPLE_EQUITY}
              totalTrades={SAMPLE_TOTAL_TRADES}
              timeframeLabel="Last 30 days"
            />
          </div>
        </section>

        <section
          className={`tt-dash-v2-perf-card tt-showcase-perf-card ${dashV2Card} flex min-h-0 flex-col gap-2`}
        >
          <p className={dashV2SectionTitle}>Performance overview</p>
          <div className="grid grid-cols-2 gap-2">
            <ShowcasePrimaryMetric
              label="Win rate"
              value={`${SAMPLE_WIN_RATE.toFixed(1)}%`}
            />
            <ShowcasePrimaryMetric
              label="Profit factor"
              value={formatProfitFactor(SAMPLE_PROFIT_FACTOR)}
            />
            <ShowcasePrimaryMetric
              label="Expectancy"
              value={formatCurrency(SAMPLE_EXPECTANCY)}
              tone={dashV2SignedPnlClass(SAMPLE_EXPECTANCY)}
            />
            <ShowcasePrimaryMetric
              label="Avg target R:R"
              value={formatRR(SAMPLE_AVG_RR)}
            />
          </div>
          <div className="tt-dash-v2-perf-detail-grid border-t border-[color:var(--tt-border-subtle)] pt-2">
            <ShowcaseDetailMetric
              label="Avg win"
              value={formatCurrency(SAMPLE_AVG_WIN)}
              tone={dashV2SignedPnlClass(SAMPLE_AVG_WIN)}
            />
            <ShowcaseDetailMetric
              label="Avg loss"
              value={formatCurrency(SAMPLE_AVG_LOSS)}
              tone={dashV2SignedPnlClass(SAMPLE_AVG_LOSS)}
            />
            <ShowcaseDetailMetric label="Trades" value={SAMPLE_TOTAL_TRADES.toLocaleString()} />
            <ShowcaseDetailMetric
              label="Open P&amp;L"
              value={formatCurrency(-128)}
              tone={dashV2SignedPnlClass(-128)}
            />
          </div>
        </section>
      </div>

      <div className="tt-showcase-analytics-grid">
        <section className={`tt-showcase-analytics-card tt-showcase-session-card ${dashV2Card}`}>
          <p className={`${dashV2SectionTitle} mb-1.5`}>Sessions</p>
          <div className="tt-showcase-session-mosaic min-h-0 flex-1">
            <DashboardSessionV2MosaicBody
              sessionPieData={SAMPLE_SESSION_PIE}
              sessionBuckets={SAMPLE_SESSION_BUCKETS}
              donutSize={128}
              layout="stacked"
            />
          </div>
        </section>

        <section className={`tt-showcase-analytics-card tt-showcase-weekday-card ${dashV2Card}`}>
          <p className={`${dashV2SectionTitle} mb-1.5`}>P&amp;L by weekday</p>
          <ShowcaseWeekdayHeatmap />
        </section>
      </div>

      <section className={`tt-showcase-recent-trade ${dashV2Card}`} aria-hidden>
        <p className={dashV2Label}>Recent trade</p>
        <div className="tt-showcase-recent-trade-row mt-1">
          <span className="tt-showcase-recent-trade-symbol">NQ</span>
          <span className="text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-secondary)]">
            Long · London
          </span>
          <SignedFinancialText
            value={842}
            className="tt-showcase-recent-trade-pnl text-[length:var(--tt-font-body)] font-[number:var(--tt-weight-semibold)]"
          />
        </div>
      </section>
    </div>
  )
}

function ShowcaseWeekdayHeatmap() {
  return (
    <div className="tt-showcase-weekday-heatmap">
      <DashboardWeekdayHeatmap
        points={SAMPLE_WEEKDAY_HEATMAP.points}
        hasActivity={SAMPLE_WEEKDAY_HEATMAP.hasActivity}
        bestLabel={SAMPLE_WEEKDAY_HEATMAP.bestLabel}
        worstLabel={SAMPLE_WEEKDAY_HEATMAP.worstLabel}
        showInlineValues
      />
    </div>
  )
}