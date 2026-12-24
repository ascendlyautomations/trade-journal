"use client"

import { useState, type ReactNode } from "react"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import ShowMoreLessButton from "@/app/components/ui/ShowMoreLessButton"
import { formatPnlCurrency } from "@/lib/formatMoney"
import {
  listExpansionControlVisible,
  visibleListSlice,
} from "@/lib/listExpansion"

const DAILY_PERFORMANCE_COLLAPSED_LIMIT = 6

type Props = {
  rows: ReadonlyArray<[string, number]>
  empty: ReactNode
  rowClassName?: string
  listClassName?: string
}

export default function PropFirmDailyPerformanceList({
  rows,
  empty,
  rowClassName = "flex items-center justify-between gap-3 border-b border-[var(--tt-border)] py-2 last:border-0",
  listClassName = "min-h-0 flex-1 space-y-0 text-sm",
}: Props) {
  const [expanded, setExpanded] = useState(false)
  const visible = visibleListSlice(rows, expanded, DAILY_PERFORMANCE_COLLAPSED_LIMIT)
  const showToggle = listExpansionControlVisible(
    rows.length,
    DAILY_PERFORMANCE_COLLAPSED_LIMIT
  )

  if (rows.length === 0) {
    return <div className={listClassName}>{empty}</div>
  }

  return (
    <div className={listClassName}>
      {visible.map(([date, pnl]) => (
        <div key={date} className={rowClassName}>
          <span className="text-[var(--tt-text-muted)]">{date}</span>
          <SignedFinancialText
            value={pnl}
            format={(amount) =>
              formatPnlCurrency(amount, {
                minimumFractionDigits: 0,
                maximumFractionDigits: 2,
              })
            }
            className="font-semibold tabular-nums"
          />
        </div>
      ))}
      {showToggle ? (
        <div className="border-t border-[var(--tt-border)] pt-2">
          <ShowMoreLessButton
            expanded={expanded}
            onToggle={() => setExpanded((open) => !open)}
          />
        </div>
      ) : null}
    </div>
  )
}

export { DAILY_PERFORMANCE_COLLAPSED_LIMIT }