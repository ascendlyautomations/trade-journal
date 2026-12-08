"use client"

import { formatDecimal, formatRR } from "@/lib/formatDisplay"

type MobileWebProfileStatsRowProps = {
  visible: boolean
  /** Locked private profiles still show public header metrics. */
  publicHeaderOnly?: boolean
  isPrivate: boolean
  totalTrades: number
  winRate: number
  totalPnl: number
  payoutTotal: number | null
  averageRr: number | null
  streakLabel: string
}

function formatMoney(value: number) {
  return value < 0
    ? `-$${Math.abs(value).toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })}`
    : `$${value.toLocaleString(undefined, {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      })}`
}

function formatPayout(value: number) {
  return formatMoney(value)
}

function StatColumn({
  label,
  value,
}: {
  label: string
  value: string
}) {
  return (
    <div className="min-w-0 flex-1 text-center">
      <p className="truncate text-[15px] font-semibold tabular-nums text-[color:var(--tt-text,#1f2328)]">
        {value}
      </p>
      <p className="truncate text-[10px] text-[color:var(--tt-text-muted,#57606a)]">
        {label}
      </p>
    </div>
  )
}

export default function MobileWebProfileStatsRow({
  visible,
  publicHeaderOnly = false,
  isPrivate,
  totalTrades,
  winRate,
  totalPnl,
  payoutTotal,
  averageRr,
  streakLabel,
}: MobileWebProfileStatsRowProps) {
  const showSummary = visible || publicHeaderOnly

  const columns: Array<{ label: string; value: string }> = [
    {
      label: "Trades",
      value: showSummary ? totalTrades.toLocaleString() : "—",
    },
    {
      label: "Win %",
      value: showSummary ? `${formatDecimal(winRate)}%` : "—",
    },
  ]

  if (!publicHeaderOnly) {
    columns.push({
      label: "Net P&L",
      value: visible ? formatMoney(totalPnl) : "—",
    })
  }

  columns.push({
    label: "Payouts",
    value: payoutTotal != null ? formatPayout(payoutTotal) : "—",
  })

  if (!publicHeaderOnly) {
    columns.push({
      label: "Avg RR",
      value: visible ? formatRR(averageRr) : "—",
    })
    columns.push({
      label: "Streak",
      value: streakLabel,
    })
  }

  return (
    <div className="px-1">
      <div className="flex flex-wrap items-start gap-y-2 py-2">
        {columns.map((col) => (
          <StatColumn key={col.label} label={col.label} value={col.value} />
        ))}
      </div>
      {!showSummary && isPrivate ? (
        <p className="pb-1 text-center text-[11px] text-[color:var(--tt-text-muted,#57606a)]">
          Request to follow to see trading stats in this row.
        </p>
      ) : null}
    </div>
  )
}