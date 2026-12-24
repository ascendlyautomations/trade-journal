"use client"

import { useEffect, useState, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { UI_MODAL_BACKDROP } from "@/lib/uiPrimitiveStyles"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"

type Props = {
  open: boolean
  busy: boolean
  hasToken: boolean
  onRetry: () => void
  onClose: () => void
  icon: ReactNode
}

const OVERLAY_CLASS =
  "fixed inset-0 z-[10080] flex items-center justify-center p-4 pt-[max(1rem,var(--safe-area-top,0px))] pb-[max(1rem,var(--safe-area-bottom,0px))]"

export default function TradeRoomBroadcastViewerConnectionLostModal({
  open,
  busy,
  hasToken,
  onRetry,
  onClose,
  icon,
}: Props) {
  const [mounted, setMounted] = useState(false)
  useModalScrollLock(open)

  useEffect(() => {
    setMounted(true)
  }, [])

  if (!open || !mounted) return null

  return createPortal(
    <div className={OVERLAY_CLASS} role="presentation">
      <div className={UI_MODAL_BACKDROP} aria-hidden />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="tt-broadcast-connection-lost-title"
        className="tt-broadcast-viewer-termination-modal relative w-full max-w-sm rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-5 shadow-[var(--tt-shadow-elevated,0_20px_50px_rgb(0_0_0_/_0.25))]"
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-accent)]"
            aria-hidden
          >
            {icon}
          </div>
          <h2
            id="tt-broadcast-connection-lost-title"
            className="text-base font-semibold text-[color:var(--tt-text)]"
          >
            Connection lost
          </h2>
          <p className="mt-2 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
            We lost the connection to this livestream. You can try again.
          </p>
          <div className="mt-5 flex w-full flex-col gap-2">
            <button
              type="button"
              disabled={!hasToken || busy}
              className="tt-v2-btn-primary min-h-[var(--tt-control-height,2.25rem)] w-full text-sm font-semibold disabled:opacity-50"
              onClick={onRetry}
            >
              {busy ? "Reconnecting…" : "Retry"}
            </button>
            <button
              type="button"
              className="tt-v2-btn-secondary min-h-[var(--tt-control-height,2.25rem)] w-full text-sm font-medium"
              onClick={onClose}
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  )
}