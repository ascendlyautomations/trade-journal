"use client"

import dynamic from "next/dynamic"
import { memo, type ReactNode } from "react"
import { formatPnlCurrency } from "@/lib/formatMoney"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"

const ProfileEquityLineChart = dynamic(
  () => import("@/app/components/profile/ProfileEquityLineChart"),
  {
    loading: () => (
      <div
        className="tt-profile-v2-analytics-skeleton-chart h-full min-h-[12rem] w-full"
        aria-hidden
      />
    ),
  }
)

export type ProfileStatisticsMode = "all" | "eval" | "funded" | "live"

type SessionBreakdownRow = {
  label: string
  count: number
  pct: number
}

type ProfileStatisticsTabProps = {
  canView: boolean
  loading: boolean
  error?: string | null
  selectedMode: ProfileStatisticsMode
  onModeChange: (mode: ProfileStatisticsMode) => void
  filteredTradesCount: number
  statsVisible: boolean
  profitFactor: number | null
  averageWinner: number | null
  averageLoser: number | null
  profitPerTrade: number | null
  biggestWin: number
  biggestLoss: number | null
  longTrades: number
  maxWinStreak: number
  maxLossStreak: number
  sessionTotal: number
  sessionBreakdown: SessionBreakdownRow[]
  currentEquity: number
  equityData: Array<{ index: number; equity: number }>
  equityChartNarrow: boolean
}

function formatCurrency(value: number) {
  return `${value < 0 ? "-" : ""}$${Math.abs(value).toLocaleString(undefined, {
    maximumFractionDigits: 2,
  })}`
}

function formatMoney(value: number) {
  return value < 0
    ? `-$${Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `$${value.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
}

function sentimentForValue(
  value: number | null | undefined,
  positiveIsGood = true
): "positive" | "negative" | undefined {
  if (value == null || !Number.isFinite(value)) return undefined
  if (value === 0) return undefined
  if (positiveIsGood) return value > 0 ? "positive" : "negative"
  return value > 0 ? "negative" : "positive"
}

function Stat({
  title,
  value,
  sentiment,
  hidden,
  financialValue,
  formatFinancial,
}: {
  title: string
  value: ReactNode
  sentiment?: "positive" | "negative"
  hidden?: boolean
  financialValue?: number | null
  formatFinancial?: (amount: number) => string
}) {
  return (
    <div className="tt-profile-v2-analytics-stat">
      <p className="tt-profile-v2-analytics-stat-label">{title}</p>
      {financialValue !== undefined && formatFinancial ? (
        <SignedFinancialText
          value={hidden ? null : financialValue}
          format={formatFinancial}
          className="tt-profile-v2-analytics-stat-value"
        />
      ) : (
        <p
          className="tt-profile-v2-analytics-stat-value"
          data-sentiment={sentiment}
          data-state={hidden ? "hidden" : undefined}
        >
          {value}
        </p>
      )}
    </div>
  )
}

const MODE_OPTIONS: Array<{ id: ProfileStatisticsMode; label: string }> = [
  { id: "all", label: "All" },
  { id: "eval", label: "Eval" },
  { id: "funded", label: "Funded" },
  { id: "live", label: "Live" },
]

function ProfileStatisticsTab({
  canView,
  loading,
  error = null,
  selectedMode,
  onModeChange,
  filteredTradesCount,
  statsVisible,
  profitFactor,
  averageWinner,
  averageLoser,
  profitPerTrade,
  biggestWin,
  biggestLoss,
  longTrades,
  maxWinStreak,
  maxLossStreak,
  sessionTotal,
  sessionBreakdown,
  currentEquity,
  equityData,
  equityChartNarrow,
}: ProfileStatisticsTabProps) {
  return (
    <div className="tt-profile-v2-stats-tab">
      {!canView ? (
        <ProfilePrivateTabMessage />
      ) : loading ? (
        <div className="space-y-4">
          <div className="tt-profile-v2-analytics-skeleton-grid">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="tt-profile-v2-analytics-skeleton-tile" />
            ))}
          </div>
          <div className="tt-profile-v2-analytics-skeleton-chart" />
        </div>
      ) : error ? (
        <div className="tt-profile-v2-analytics-error" role="alert">
          <p>{error}</p>
        </div>
      ) : (
        <>
          <div className="tt-profile-v2-analytics-toolbar">
            <div
              className="tt-profile-v2-analytics-mode-group"
              role="group"
              aria-label="Trading account mode"
            >
              {MODE_OPTIONS.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={selectedMode === id}
                  onClick={() => onModeChange(id)}
                  className="tt-profile-v2-analytics-mode-btn"
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {filteredTradesCount === 0 ? (
            <p className="tt-profile-v2-tab-empty">
              No trades for this filter selection
            </p>
          ) : null}

          <div className="tt-profile-v2-analytics-metrics-grid">
            <Stat
              title="Profit Factor"
              value={
                statsVisible
                  ? profitFactor == null
                    ? "—"
                    : profitFactor.toLocaleString(undefined, {
                        minimumFractionDigits: 0,
                        maximumFractionDigits: 2,
                      })
                  : "—"
              }
              sentiment={
                statsVisible && profitFactor != null
                  ? profitFactor >= 1
                    ? "positive"
                    : "negative"
                  : undefined
              }
              hidden={!statsVisible}
            />
            <Stat
              title="Avg Winner"
              value={
                statsVisible && averageWinner != null
                  ? formatCurrency(averageWinner)
                  : "—"
              }
              financialValue={
                statsVisible && averageWinner != null ? averageWinner : null
              }
              formatFinancial={formatCurrency}
              hidden={!statsVisible || averageWinner == null}
            />
            <Stat
              title="Avg Loser"
              value={
                statsVisible && averageLoser != null
                  ? formatCurrency(averageLoser)
                  : "—"
              }
              financialValue={
                statsVisible && averageLoser != null ? averageLoser : null
              }
              formatFinancial={formatCurrency}
              hidden={!statsVisible || averageLoser == null}
            />
            <Stat
              title="Profit / Trade"
              value={
                statsVisible && profitPerTrade != null
                  ? formatCurrency(profitPerTrade)
                  : "—"
              }
              financialValue={
                statsVisible && profitPerTrade != null ? profitPerTrade : null
              }
              formatFinancial={formatCurrency}
              hidden={!statsVisible || profitPerTrade == null}
            />
            <Stat
              title="Biggest Win"
              value={
                statsVisible && filteredTradesCount > 0
                  ? formatPnlCurrency(biggestWin)
                  : "—"
              }
              financialValue={
                statsVisible && filteredTradesCount > 0 ? biggestWin : null
              }
              formatFinancial={(n) =>
                formatPnlCurrency(n, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })
              }
              hidden={!statsVisible || filteredTradesCount === 0}
            />
            <Stat
              title="Biggest Loss"
              value={
                statsVisible && biggestLoss != null
                  ? formatPnlCurrency(biggestLoss)
                  : "—"
              }
              financialValue={
                statsVisible && biggestLoss != null ? biggestLoss : null
              }
              formatFinancial={(n) =>
                formatPnlCurrency(n, {
                  minimumFractionDigits: 0,
                  maximumFractionDigits: 2,
                })
              }
              hidden={!statsVisible || biggestLoss == null}
            />
            <Stat
              title="Long Trades"
              value={statsVisible ? longTrades : "—"}
              hidden={!statsVisible}
            />
            <Stat
              title="Largest Streaks"
              value={
                statsVisible ? `W${maxWinStreak} / L${maxLossStreak}` : "—"
              }
              hidden={!statsVisible}
            />
          </div>

          <div className="tt-profile-v2-analytics-panel">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="tt-profile-v2-analytics-panel-title">
                Trading Sessions
              </h3>
              <p className="tt-profile-v2-analytics-panel-meta">
                {sessionTotal > 0
                  ? `${sessionTotal} trades tagged`
                  : "No session data"}
              </p>
            </div>
            {sessionBreakdown.length === 0 ? (
              <p className="tt-profile-v2-tab-empty">
                Add session tags to trades to unlock this breakdown.
              </p>
            ) : (
              <div className="space-y-2.5">
                {sessionBreakdown.map((row) => (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-[var(--tt-text)]">
                        {row.label}
                      </span>
                      <span className="tabular-nums text-[var(--tt-text-muted)]">
                        {row.pct.toFixed(0)}%
                      </span>
                    </div>
                    <div className="tt-profile-v2-analytics-session-bar-track">
                      <div
                        className="tt-profile-v2-analytics-session-bar-fill"
                        style={{
                          width: `${Math.max(4, Math.round(row.pct))}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="tt-profile-v2-analytics-panel tt-profile-v2-equity-panel">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <h2 className="tt-profile-v2-analytics-panel-title">
                Equity Curve
              </h2>
              {filteredTradesCount > 0 && statsVisible ? (
                <SignedFinancialText
                  value={currentEquity}
                  format={formatMoney}
                  className="tt-profile-v2-analytics-stat-value text-lg sm:text-xl"
                />
              ) : null}
            </div>

            <div
              className={`tt-profile-v2-equity-chart-wrap ${
                equityChartNarrow ? "max-md:min-h-[280px]" : ""
              }`}
            >
              {filteredTradesCount > 0 && equityData.length > 0 ? (
                <ProfileEquityLineChart
                  data={equityData}
                  narrow={equityChartNarrow}
                />
              ) : (
                <p className="tt-profile-v2-tab-empty py-8 text-center">
                  Not enough trade history to chart equity yet.
                </p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  )
}

export default memo(ProfileStatisticsTab)