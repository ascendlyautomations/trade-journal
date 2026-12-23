"use client"

import { Lock } from "lucide-react"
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
        {isPublic ? (
          <p className="text-xs text-[color:var(--tt-text-muted)]">
            This trade will be visible on your profile and feed.
          </p>
        ) : (
          <p className="flex items-center gap-1.5 text-xs text-[color:var(--tt-text-muted)]">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
            Only you can see this trade.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={onToggle}
        className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
          isPublic
            ? "border-[color:color-mix(in_srgb,var(--tt-accent)_35%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-accent)_18%,transparent)] text-[color:var(--tt-accent)]"
            : "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-muted)]"
        }`}
      >
        {isPublic ? "Public" : "Private"}
      </button>
    </div>
  )
}