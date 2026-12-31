"use client"

import dynamic from "next/dynamic"
import { memo, type ComponentProps } from "react"
import DashboardWidgetEmptyState from "./DashboardWidgetEmptyState"
import { dashboardInsightTitleClass } from "./dashboardInsightStyles"
import { formatCurrency } from "@/lib/formatCurrency"
import { formatRR } from "@/lib/formatDisplay"
import "./dashboardSymbolPerformance.css"

const SYMBOL_TABLE_VERTICAL_SCROLL_MIN_ROWS = 9

const DashboardLongShort = dynamic(() => import("./DashboardLongShort"), {
  loading: () => <div className="h-44 animate-pulse rounded-xl bg-white/5" />,
})
const DashboardHoldTime = dynamic(() => import("./DashboardHoldTime"), {
  loading: () => <div className="h-44 animate-pulse rounded-xl bg-white/5" />,
})
const DashboardWeekdayChart = dynamic(() => import("./DashboardWeekdayChart"), {
  loading: () => (
    <div className="min-h-[260px] animate-pulse rounded-xl border border-white/10 bg-white/5 lg:min-h-[300px]" />
  ),
})

type SymbolPerformanceRow = {
  ticker: string
  totalTrades: number
  wins: number
  winRate: number
  totalPnL: number
  avgRR: number | null
}

type DashboardAnalyticsProps = {
  symbolPerformanceRows: SymbolPerformanceRow[]
  hasAnyTrades: boolean
  deferredSectionsReady: boolean
  weekdayData: ComponentProps<typeof DashboardWeekdayChart>["data"]
  longShortPerformance: ComponentProps<typeof DashboardLongShort>["performance"]
  holdTimeStats: ComponentProps<typeof DashboardHoldTime>["stats"]
  totalTrades: number
  /** Force Long vs Short comparison table (mobile Analytics tab). */
  longShortLayout?: ComponentProps<typeof DashboardLongShort>["layout"]
  sections?: "all" | "symbol"
  /** Drop outer card chrome when wrapped in a phone chart block. */
  embedded?: boolean
}

function formatNumber(value: number) {
  if (value === null || value === undefined) return "-"
  return value.toLocaleString()
}

function SymbolPerformanceTable({
  rows,
}: {
  rows: SymbolPerformanceRow[]
}) {
  const scrollable = rows.length >= SYMBOL_TABLE_VERTICAL_SCROLL_MIN_ROWS

  return (
    <div className="tt-dash-symbol-performance">
      <div
        className={`tt-dash-symbol-performance__scroll${
          scrollable ? "" : " tt-dash-symbol-performance__scroll--short"
        }`}
      >
        <table className="tt-dash-symbol-performance__table hidden md:table">
          <colgroup>
            <col style={{ width: "26%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "14%" }} />
            <col style={{ width: "28%" }} />
            <col style={{ width: "18%" }} />
          </colgroup>
          <thead>
            <tr>
              <th className="tt-dash-symbol-performance__th--ticker" scope="col">
                Ticker
              </th>
              <th className="tt-dash-symbol-performance__th--num" scope="col">
                Trades
              </th>
              <th className="tt-dash-symbol-performance__th--num" scope="col">
                Win %
              </th>
              <th className="tt-dash-symbol-performance__th--num" scope="col">
                Total P&amp;L
              </th>
              <th className="tt-dash-symbol-performance__th--num" scope="col">
                Avg RR
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.ticker}>
                <td>
                  <span
                    className="tt-dash-symbol-performance__cell tt-dash-symbol-performance__cell--ticker"
                    title={row.ticker}
                  >
                    {row.ticker}
                  </span>
                </td>
                <td>
                  <span className="tt-dash-symbol-performance__cell tt-dash-symbol-performance__cell--num">
                    {formatNumber(row.totalTrades)}
                  </span>
                </td>
                <td>
                  <span className="tt-dash-symbol-performance__cell tt-dash-symbol-performance__cell--num">
                    {row.winRate.toFixed(1)}%
                  </span>
                </td>
                <td>
                  <span
                    className={`tt-dash-symbol-performance__cell tt-dash-symbol-performance__cell--num ${
                      row.totalPnL >= 0
                        ? "text-[color:var(--tt-positive)]"
                        : "text-[color:var(--tt-negative)]"
                    }`}
                    title={formatCurrency(row.totalPnL)}
                  >
                    {formatCurrency(row.totalPnL)}
                  </span>
                </td>
                <td>
                  <span className="tt-dash-symbol-performance__cell tt-dash-symbol-performance__cell--num">
                    {formatRR(row.avgRR)}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function DashboardAnalytics({
  symbolPerformanceRows,
  hasAnyTrades,
  deferredSectionsReady,
  weekdayData,
  longShortPerformance,
  holdTimeStats,
  totalTrades,
  longShortLayout = "auto",
  sections = "all",
  embedded = false,
}: DashboardAnalyticsProps) {
  const symbolOnly = sections === "symbol"

  return (
    <div className="flex flex-col gap-2 max-lg:gap-2 lg:gap-3">
      <div
        className={
          symbolOnly
            ? "grid grid-cols-1"
            : "grid grid-cols-1 gap-2 max-lg:gap-2 lg:gap-3 lg:grid-cols-3 lg:items-stretch"
        }
      >
        <div
          className={
            embedded
              ? "w-full min-w-0"
              : "h-full min-w-0 overflow-x-hidden rounded-xl border border-white/10 bg-white/10 p-2.5 max-lg:px-2 max-lg:pb-1.5 max-lg:pt-1.5 lg:p-4 lg:col-span-2"
          }
        >
          {embedded ? null : (
            <h3 className={dashboardInsightTitleClass}>Symbol Performance</h3>
          )}

          {symbolPerformanceRows.length === 0 ? (
            <DashboardWidgetEmptyState
              variant={hasAnyTrades ? "needs-more-trades" : "no-trades"}
              showImportCsv={!hasAnyTrades}
              className="py-8"
            />
          ) : (
            <>
              <ul className="space-y-1.5 md:hidden">
                {symbolPerformanceRows.map((row) => (
                  <li
                    key={row.ticker}
                    className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-white/5 px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">
                        {row.ticker}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        {formatNumber(row.totalTrades)} trades ·{" "}
                        {row.winRate.toFixed(1)}%
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-semibold tabular-nums ${
                          row.totalPnL >= 0 ? "text-[color:var(--tt-positive)]" : "text-[color:var(--tt-negative)]"
                        }`}
                      >
                        {formatCurrency(row.totalPnL)}
                      </p>
                      <p className="text-[11px] text-gray-400">
                        RR {formatRR(row.avgRR)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
              <SymbolPerformanceTable rows={symbolPerformanceRows} />
            </>
          )}
        </div>

        {symbolOnly ? null : (
          <div className="hidden lg:block tt-dash-hide-desktop-v1">
            {deferredSectionsReady ? (
              <DashboardWeekdayChart data={weekdayData} totalTrades={totalTrades} />
            ) : (
              <div className="h-48 animate-pulse rounded-xl border border-white/10 bg-white/5" />
            )}
          </div>
        )}
      </div>

      {symbolOnly ? null : (
        <div className="grid grid-cols-1 gap-2 max-lg:gap-2 lg:gap-3 lg:grid-cols-3 lg:items-stretch">
          <DashboardLongShort
            performance={longShortPerformance}
            totalTrades={totalTrades}
            layout={longShortLayout}
          />
          <div className="lg:col-span-2">
            <DashboardHoldTime stats={holdTimeStats} totalTrades={totalTrades} />
          </div>
        </div>
      )}
    </div>
  )
}

export default memo(DashboardAnalytics)
