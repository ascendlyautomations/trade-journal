"use client"

import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { NAVBAR_HEIGHT_CLASS } from "@/app/components/ui/DetailModalShell"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"
import AnalystWorkspace from "./AnalystWorkspace"
import {
  type AnalystTradeRow,
  formatAnalystCurrency,
  formatAnalystTradeSummaryDate,
} from "@/lib/analyst/analystDisplay"
import type { AnalystChatMessage } from "./AnalystMessageThread"

type AnalystMobileAnalysisSheetProps = {
  open: boolean
  onClose: () => void
  selectedTrade: AnalystTradeRow
  tradePanelExpanded: boolean
  setTradePanelExpanded: (expanded: boolean | ((v: boolean) => boolean)) => void
  messages: AnalystChatMessage[]
  loading: boolean
  historyLoading?: boolean
  analysisInProgress: boolean
  input: string
  setInput: (value: string) => void
  onRunAnalysis: () => void
  onSendMessage: () => void
  screenshotUrl: string | null
}

export default function AnalystMobileAnalysisSheet({
  open,
  onClose,
  selectedTrade,
  ...workspace
}: AnalystMobileAnalysisSheetProps) {
  const mounted = typeof document !== "undefined"
  const touchStartY = useRef<number | null>(null)

  useModalScrollLock(open)

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  if (!open || !mounted) return null

  function handleTouchStart(e: React.TouchEvent) {
    touchStartY.current = e.touches[0]?.clientY ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const startY = touchStartY.current
    touchStartY.current = null
    if (startY == null) return
    const endY = e.changedTouches[0]?.clientY
    if (endY != null && endY - startY > 72) onClose()
  }

  const pnl = Number(selectedTrade.pnl ?? 0)

  return createPortal(
    <div
      className={`tt-mobile-web-keyboard-shell fixed inset-x-0 bottom-0 ${NAVBAR_HEIGHT_CLASS} z-[9000] flex flex-col overflow-hidden tt-analyst-v2-mobile-sheet pb-[max(0.25rem,env(safe-area-inset-bottom))] lg:hidden`}
      role="dialog"
      aria-modal="true"
      aria-label="Trade analysis"
    >
      <header
        className="flex shrink-0 items-start gap-3 border-b border-[color:var(--tt-border)] px-4 py-3"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {selectedTrade.ticker} • {selectedTrade.direction || "—"}
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--tt-text-muted)]">
            {formatAnalystTradeSummaryDate(selectedTrade.created_at)}
          </p>
          <p
            className="mt-0.5 text-sm font-semibold"
            style={{
              color: pnl >= 0 ? "var(--tt-positive)" : "var(--tt-negative)",
            }}
          >
            {formatAnalystCurrency(selectedTrade.pnl)}
          </p>
        </div>
        <ModalCloseButton onClick={onClose} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden px-3 pb-[max(0.5rem,var(--safe-area-bottom))] pt-2">
        <AnalystWorkspace
          {...workspace}
          selectedTrade={selectedTrade}
          showContextCard
        />
      </div>
    </div>,
    document.body
  )
}