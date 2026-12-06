"use client"

import { useMemo, useState } from "react"
import { formatDecimal, formatRR } from "@/lib/formatDisplay"
import { formatHoldDurationSeconds } from "@/lib/tradeTimingDisplay"
import { knownPnl } from "@/lib/analytics/knownPnl"
import { resolveRealizedRr } from "@/lib/tradePointsAndRealizedRr"
import {
  cohortForFilter,
  comparisonFilterAvailable,
  initialComparisonFilter,
  type TradeDetailComparisonFilter,
} from "@/lib/trade/tradeDetailAnalytics"
import { useTradeDetailOwnerComparison } from "@/lib/trade/useTradeDetailOwnerComparison"

const FILTER_LABELS: Record<TradeDetailComparisonFilter, string> = {
  all: "All",
  accountMode: "Account/Mode",
  setup: "Setup",
  session: "Session",
}

type Props = {
  trade: Record<string, unknown>
}

export default function JournalTradeDetailComparison({ trade }: Props) {
  const { loading, error, bundle, filterContext } = useTradeDetailOwnerComparison(trade)
  const [selectedFilter, setSelectedFilter] = useState<TradeDetailComparisonFilter>(() =>
    bundle ? initialComparisonFilter(bundle) : "all"
  )

  const activeFilter = useMemo(() => {
    if (!bundle) return selectedFilter
    if (cohortForFilter(bundle, selectedFilter)) return selectedFilter
    return initialComparisonFilter(bundle)
  }, [bundle, selectedFilter])

  const cohort = bundle ? cohortForFilter(bundle, activeFilter) : null

  const tradePnl = knownPnl(trade.pnl)
  const tradeTargetRr =
    trade.rr != null && trade.rr !== "" ? Number(trade.rr) : null
  const tradeRealizedRr = resolveRealizedRr(trade)
  const entry = trade.entry_time ?? trade.created_at
  const exit = trade.exit_time
  let tradeHoldSeconds: number | null = null
  if (trade.duration_seconds != null && Number(trade.duration_seconds) > 0) {
    tradeHoldSeconds = Math.floor(Number(trade.duration_seconds))
  } else if (entry && exit) {
    const diff = Date.parse(String(exit)) - Date.parse(String(entry))
    if (Number.isFinite(diff) && diff > 0) tradeHoldSeconds = Math.floor(diff / 1000)
  }

  const winText =
    tradePnl != null ? (tradePnl > 0 ? "Win" : tradePnl < 0 ? "Loss" : "BE") : "—"

  const emptyMessage =
    activeFilter === "setup"
      ? "Add a setup to compare against similar trades."
      : activeFilter === "session"
        ? "Add a session to compare within that session."
        : "Not enough prior trades in this cohort yet (minimum 5)."

  return (
    <section className="tt-trade-detail-v2-section">
      <h2 className="tt-trade-detail-v2-section-title">Compared to your trades</h2>

      {loading ? (
        <p className="tt-trade-detail-v2-muted text-sm">Loading comparison…</p>
      ) : error ? (
        <p className="tt-trade-detail-v2-muted text-sm">{error}</p>
      ) : !bundle ? (
        <p className="tt-trade-detail-v2-muted text-sm">{emptyMessage}</p>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {(
              Object.keys(FILTER_LABELS) as TradeDetailComparisonFilter[]
            ).map((key) => {
              if (!comparisonFilterAvailable(filterContext, key)) return null
              const selected = activeFilter === key
              return (
                <button
                  key={key}
                  type="button"
                  className={
                    selected
                      ? "rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs"
                      : "rounded-full border border-white/10 px-3 py-1 text-xs text-gray-400"
                  }
                  onClick={() => setSelectedFilter(key)}
                >
                  {FILTER_LABELS[key]}
                </button>
              )
            })}
          </div>

          {cohort ? (
            <>
              <p className="tt-trade-detail-v2-muted text-xs">
                {cohort.tradeCount} prior trades in this cohort
              </p>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <span className="text-gray-500">Metric</span>
                <span className="text-gray-500">This trade</span>
                <span className="text-gray-500">Cohort avg</span>
              </div>
              <ComparisonRow
                label="P&L"
                thisValue={
                  tradePnl != null ? `$${formatDecimal(tradePnl, 2)}` : "—"
                }
                avgValue={`$${formatDecimal(cohort.avgPnL, 2)}`}
              />
              {cohort.winRate != null ? (
                <ComparisonRow
                  label="Win rate"
                  thisValue={winText}
                  avgValue={`${Math.round(cohort.winRate * 100)}%`}
                />
              ) : null}
              {tradeTargetRr != null && cohort.avgTargetRr != null ? (
                <ComparisonRow
                  label="Target R:R"
                  thisValue={formatRR(tradeTargetRr, "—")}
                  avgValue={formatRR(cohort.avgTargetRr, "—")}
                />
              ) : null}
              {tradeRealizedRr != null && cohort.avgRealizedRr != null ? (
                <ComparisonRow
                  label="Realized R:R"
                  thisValue={formatRR(tradeRealizedRr, "—")}
                  avgValue={formatRR(cohort.avgRealizedRr, "—")}
                />
              ) : null}
              {tradeHoldSeconds != null && cohort.avgHoldSeconds != null ? (
                <ComparisonRow
                  label="Hold"
                  thisValue={formatHoldDurationSeconds(tradeHoldSeconds) ?? "—"}
                  avgValue={formatHoldDurationSeconds(cohort.avgHoldSeconds) ?? "—"}
                />
              ) : null}
              {cohort.findings.map((line) => (
                <p key={line} className="tt-trade-detail-v2-muted text-xs leading-relaxed">
                  {line}
                </p>
              ))}
            </>
          ) : (
            <p className="tt-trade-detail-v2-muted text-sm">{emptyMessage}</p>
          )}
        </div>
      )}
    </section>
  )
}

function ComparisonRow({
  label,
  thisValue,
  avgValue,
}: {
  label: string
  thisValue: string
  avgValue: string
}) {
  return (
    <div className="grid grid-cols-3 gap-2 text-sm">
      <span>{label}</span>
      <span>{thisValue}</span>
      <span>{avgValue}</span>
    </div>
  )
}