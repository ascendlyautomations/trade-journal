"use client"

import { createPortal } from "react-dom"
import { useEffect } from "react"
import { formatRR, formatSignedTradeCardPnl } from "@/lib/formatDisplay"
import { UI_MODAL_BACKDROP } from "@/lib/uiPrimitiveStyles"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"

export type DmSendTradePickerTrade = {
  id: string
  ticker?: string | null
  direction?: string | null
  pnl?: unknown
  rr?: unknown
}

type DmSendTradePickerModalProps = {
  open: boolean
  onClose: () => void
  trades: DmSendTradePickerTrade[]
  loading: boolean
  error: string | null
  onSelectTrade: (trade: DmSendTradePickerTrade) => void
}

function directionLabel(direction: unknown): string {
  const raw = direction != null ? String(direction).trim() : ""
  if (!raw) return "—"
  return raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()
}

function pnlToneClass(pnl: unknown): string {
  const n = Number(pnl)
  if (!Number.isFinite(n)) return "text-[color:var(--tt-text-muted)]"
  return n >= 0
    ? "text-[color:var(--tt-positive)]"
    : "text-[color:var(--tt-negative)]"
}

export default function DmSendTradePickerModal({
  open,
  onClose,
  trades,
  loading,
  error,
  onSelectTrade,
}: DmSendTradePickerModalProps) {
  useModalScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div
      className="tt-messages-v2-send-trade-picker fixed inset-0 z-[10060] flex items-center justify-center p-4"
      role="presentation"
      onClick={onClose}
    >
      <div className={UI_MODAL_BACKDROP} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Send a trade"
        className="tt-messages-v2-send-trade-picker-dialog relative w-full max-w-md rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-6 text-[color:var(--tt-text)] shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="mb-3 text-xl font-semibold text-[color:var(--tt-text)]">
          Send a trade
        </h2>
        <div className="tt-messages-v2-send-trade-picker-list max-h-80 space-y-2 overflow-y-auto pr-1">
          {loading ? (
            <p className="text-sm text-[color:var(--tt-text-muted)]">
              Loading trades…
            </p>
          ) : error && trades.length === 0 ? (
            <p className="text-sm text-[color:var(--tt-negative)]">{error}</p>
          ) : error ? (
            <p className="mb-2 text-sm text-[color:var(--tt-negative)]">{error}</p>
          ) : null}
          {!loading && trades.length === 0 && !error ? (
            <p className="text-sm text-[color:var(--tt-text-muted)]">
              No trades available to share.
            </p>
          ) : null}
          {trades.map((trade) => (
            <button
              key={trade.id}
              type="button"
              onClick={() => onSelectTrade(trade)}
              className="tt-messages-v2-send-trade-picker-row flex w-full cursor-pointer flex-col rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-3 text-left transition hover:bg-[color:var(--tt-surface-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[color:var(--tt-accent)] active:border-[color:var(--tt-accent)] active:bg-[color:color-mix(in_srgb,var(--tt-accent)_12%,var(--tt-surface))]"
            >
              <p className="font-medium text-[color:var(--tt-text)]">
                {trade.ticker ?? "—"} • {directionLabel(trade.direction)}
              </p>
              <p className="mt-0.5 text-sm text-[color:var(--tt-text-secondary)]">
                <span
                  className={`font-semibold tabular-nums ${pnlToneClass(trade.pnl)}`}
                >
                  {formatSignedTradeCardPnl(trade.pnl)}
                </span>
                <span className="text-[color:var(--tt-text-muted)]">
                  {" "}
                  • RR {formatRR(trade.rr)}
                </span>
              </p>
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          className="tt-v2-btn-secondary mt-4 w-full"
        >
          Close
        </button>
      </div>
    </div>,
    document.body
  )
}