"use client"

import { TRADE_ENTRY_V2_SHARE_PANEL_CLASS } from "@/lib/tradeFormUi"

type TradePublicShareToggleProps = {
  isPublic: boolean
  onToggle: () => void
}

export default function TradePublicShareToggle({
  isPublic,
  onToggle,
}: TradePublicShareToggleProps) {
  return (
    <div className={TRADE_ENTRY_V2_SHARE_PANEL_CLASS}>
      <div>
        <p className="text-sm font-medium text-[color:var(--tt-text)]">Share Publicly</p>
        <p className="text-xs text-[color:var(--tt-text-muted)]">
          {isPublic
            ? "This trade will be visible on your profile and feed."
            : "🔒 Only you can see this trade."}
        </p>
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
          isPublic
            ? "border-blue-400/30 bg-blue-500/20 text-blue-300"
            : "border-white/10 bg-white/10 text-gray-400"
        }`}
      >
        {isPublic ? "Public" : "Private"}
      </button>
    </div>
  )
}