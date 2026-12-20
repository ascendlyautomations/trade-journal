"use client"

import { formatDecimal, formatRR } from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { formatCurrency } from "@/lib/formatCurrency"
import { memo, useMemo } from "react"

type ProfileOverviewStatsProps = {
  visible: boolean
  /** When true, only the four public header metrics are shown (locked private profiles). */
  publicHeaderOnly?: boolean
  isPrivate?: boolean
  totalTrades: number
  winRate: number
  totalPnl: number
  payoutTotal: number | null
  averageRr: number | null
  profitFactor: number | null
  streakLabel: string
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

type StatItem = {
  key: string
  label: string
  display: string
  sentiment?: "positive" | "negative"
  state?: "hidden" | "payout"
}

function ProfileOverviewStats({
  visible,
  publicHeaderOnly = false,
  totalTrades,
  winRate,
  totalPnl,
  payoutTotal,
  averageRr,
  profitFactor: _profitFactor,
  streakLabel,
}: ProfileOverviewStatsProps) {
  const showSummary = visible || publicHeaderOnly

  const items = useMemo(() => {
    const list: StatItem[] = [
      {
        key: "trades",
        label: "Trades",
        display: showSummary ? String(totalTrades) : "—",
        state: showSummary ? undefined : "hidden",
      },
      {
        key: "win",
        label: "Win %",
        display: showSummary ? `${formatDecimal(winRate)}%` : "—",
        state: showSummary ? undefined : "hidden",
      },
    ]

    if (!publicHeaderOnly) {
      list.push({
        key: "pnl",
        label: "Net P&L",
        display: visible ? formatMoney(totalPnl) : "—",
        sentiment: visible
          ? totalPnl >= 0
            ? "positive"
            : "negative"
          : undefined,
        state: visible ? undefined : "hidden",
      })
    }

    list.push({
      key: "payouts",
      label: "Payouts",
      display: payoutTotal != null ? formatMoney(payoutTotal) : "—",
      state: payoutTotal != null ? "payout" : undefined,
    })

    if (!publicHeaderOnly) {
      list.push({
        key: "rr",
        label: "Avg RR",
        display: visible ? formatRR(averageRr) : "—",
        state: visible ? undefined : "hidden",
      })
      const streakPositive = streakLabel.startsWith("W")
      const streakNegative = streakLabel.startsWith("L")
      list.push({
        key: "streak",
        label: "Streak",
        display: streakLabel,
        sentiment: streakPositive
          ? "positive"
          : streakNegative
            ? "negative"
            : undefined,
      })
    }

    return list
  }, [
    averageRr,
    payoutTotal,
    publicHeaderOnly,
    showSummary,
    streakLabel,
    totalPnl,
    totalTrades,
    visible,
    winRate,
  ])

  return (
    <section
      className="tt-profile-v2-stats-band"
      aria-label="Trading overview"
    >
      <ul className="tt-profile-v2-stats-list">
        {items.map((item) => (
          <li key={item.key} className="tt-profile-v2-stat-item">
            <p className="tt-profile-v2-stat-label">{item.label}</p>
            {item.key === "pnl" ? (
              <SignedFinancialText
                value={visible ? totalPnl : null}
                format={formatCurrency}
                className="tt-profile-v2-stat-value"
              />
            ) : (
              <p
                className="tt-profile-v2-stat-value"
                data-sentiment={item.sentiment}
                data-state={item.state}
              >
                {item.display}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

export default memo(ProfileOverviewStats)