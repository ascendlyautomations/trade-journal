"use client"

import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"

type AnalyzeTradeProgressModalProps = {
  open: boolean
  percent: number
  status: string
}

export default function AnalyzeTradeProgressModal({
  open,
  percent,
  status,
}: AnalyzeTradeProgressModalProps) {
  const [mounted, setMounted] = useState(false)
  const clamped = Math.max(0, Math.min(100, percent))

  useEffect(() => {
    setMounted(true)
  }, [])

  useModalScrollLock(open)

  if (!open || !mounted) return null

  return createPortal(
    <div
      className="fixed inset-0 z-[10060] flex items-center justify-center p-4"
      role="presentation"
      aria-hidden={!open}
    >
      <div
        className="tt-analyst-v2-progress-backdrop absolute inset-0"
        aria-hidden
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-live="polite"
        aria-busy="true"
        aria-label="AI trade analysis in progress"
        className="tt-analyst-v2-progress-dialog relative w-full max-w-md p-6 transition-opacity duration-300"
      >
        <div className="text-center">
          <div className="tt-analyst-v2-progress-icon mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-2xl">
            🧠
          </div>
          <h2 className="text-lg font-semibold text-[color:var(--tt-text)]">AI Analyst</h2>
          <p className="mt-1 text-sm text-[color:var(--tt-text-muted)]">
            Analyzing your trade...
          </p>
        </div>

        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between text-xs text-[color:var(--tt-text-muted)]">
            <span>Progress</span>
            <span className="tabular-nums text-[color:var(--tt-text-secondary)]">
              {clamped}%
            </span>
          </div>
          <div className="tt-analyst-v2-progress-track h-2 overflow-hidden rounded-full">
            <div
              className="tt-analyst-v2-progress-fill h-full rounded-full transition-[width] duration-300 ease-out"
              style={{ width: `${clamped}%` }}
            />
          </div>
          <p
            key={status}
            className="mt-3 min-h-[1.25rem] text-center text-sm text-[color:var(--tt-text-secondary)] transition-opacity duration-200"
          >
            {status}
          </p>
        </div>
      </div>
    </div>,
    document.body
  )
}
