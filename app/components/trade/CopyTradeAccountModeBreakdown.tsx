"use client"

import { useMemo } from "react"
import {
  formatCopyTradePublicModeSummaryFromTrades,
  type CopyTradeWireRow,
} from "@/lib/copyTradePresentation"
import { isCopyTradedMode } from "@/lib/tradeMode"

export type CopyTradeBreakdownSurface =
  | "default"
  | "profile-v2"
  | "feed-v2"
  | "trades-v2"

type CopyTradeAccountModeBreakdownProps = {
  trade: CopyTradeWireRow | null | undefined
  /** Grouped sibling rows for one copy action (Trades page / profile batch). */
  members?: readonly CopyTradeWireRow[]
  surface?: CopyTradeBreakdownSurface
  className?: string
}

function surfaceClassName(surface: CopyTradeBreakdownSurface): string {
  switch (surface) {
    case "profile-v2":
      return "tt-profile-v2-copy-mode-breakdown"
    case "feed-v2":
      return "tt-feed-v2-copy-mode-breakdown"
    case "trades-v2":
      return "tt-trades-v2-copy-mode-breakdown"
    default:
      return "tt-copy-mode-breakdown"
  }
}

/**
 * Public copy-trade account-type breakdown (iOS `copyTradeGroupedModeSummary`).
 * Uses `participating_account_modes` and sibling rows — never infers types from P&amp;L.
 */
export default function CopyTradeAccountModeBreakdown({
  trade,
  members,
  surface = "default",
  className = "",
}: CopyTradeAccountModeBreakdownProps) {
  const summary = useMemo(() => {
    if (!trade || !isCopyTradedMode(trade)) return null
    const rows =
      members != null && members.length > 0 ? [...members] : [trade]
    return formatCopyTradePublicModeSummaryFromTrades(rows)
  }, [trade, members])

  if (!summary) return null

  return (
    <p
      className={`${surfaceClassName(surface)} ${className}`.trim()}
      data-testid="copy-trade-public-mode-summary"
    >
      {summary}
    </p>
  )
}