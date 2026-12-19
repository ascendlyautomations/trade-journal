"use client"

import type { CopyTradeBreakdownSurface } from "@/app/components/trade/CopyTradeAccountModeBreakdown"

type CopyTradePublicModeSummaryProps = {
  summary: string | null | undefined
  className?: string
  surface?: CopyTradeBreakdownSurface
}

/** Pre-hydrated summary string (e.g. feed `copy_trade_mode_summary`). */
export default function CopyTradePublicModeSummary({
  summary,
  className = "",
  surface = "default",
}: CopyTradePublicModeSummaryProps) {
  const text = summary?.trim()
  if (!text) return null
  const surfaceClass =
    surface === "profile-v2"
      ? "tt-profile-v2-copy-mode-breakdown"
      : surface === "feed-v2"
        ? "tt-feed-v2-copy-mode-breakdown"
        : surface === "trades-v2"
          ? "tt-trades-v2-copy-mode-breakdown"
          : "tt-copy-mode-breakdown"
  return (
    <p
      className={`${surfaceClass} ${className}`.trim()}
      data-testid="copy-trade-public-mode-summary"
    >
      {text}
    </p>
  )
}
