"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { dashV2Label, dashV2SectionTitle } from "./dashboardV2Styles"

type Props = {
  open: boolean
  onClose: () => void
  anchorRef: React.RefObject<HTMLElement | null>
  showPublicOnly: boolean
  onTogglePublicOnly: () => void
  showShareControls: boolean
}

export default function DashboardV2MoreFiltersPopover({
  open,
  onClose,
  anchorRef,
  showPublicOnly,
  onTogglePublicOnly,
  showShareControls,
}: Props) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ top: 72, left: 12 })

  useLayoutEffect(() => {
    if (!open) return
    const anchor = anchorRef.current
    if (!anchor) return
    const rect = anchor.getBoundingClientRect()
    setPosition({
      top: rect.bottom + 6,
      left: Math.min(
        Math.max(12, rect.left + rect.width / 2 - 170),
        window.innerWidth - 372
      ),
    })
  }, [open, anchorRef])

  useEffect(() => {
    if (!open) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, onClose])

  useEffect(() => {
    if (!open) return
    function onPointerDown(e: MouseEvent) {
      const target = e.target as Node
      if (panelRef.current?.contains(target)) return
      if (anchorRef.current?.contains(target)) return
      onClose()
    }
    window.addEventListener("mousedown", onPointerDown)
    return () => window.removeEventListener("mousedown", onPointerDown)
  }, [open, onClose, anchorRef])

  if (!open || typeof document === "undefined") return null

  return createPortal(
  <div
      ref={panelRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="dash-v2-more-filters-title"
      className="fixed z-[10045] w-[min(22.5rem,calc(100vw-1.5rem))] rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-3 shadow-[var(--tt-shadow-elevated)]"
      style={{ top: position.top, left: position.left }}
    >
      <div className="mb-3 flex items-center justify-between gap-2 border-b border-[color:var(--tt-border)] pb-2">
        <h2
          id="dash-v2-more-filters-title"
          className={`${dashV2SectionTitle} normal-case tracking-normal text-[color:var(--tt-text)]`}
        >
          More filters
        </h2>
        <ModalCloseButton onClick={onClose} />
      </div>

      {showShareControls && showPublicOnly ? (
        <p className={`${dashV2Label} mb-2 flex items-center gap-1.5`}>
          <span
            className="inline-block h-1.5 w-1.5 rounded-full bg-[color:var(--tt-accent)]"
            aria-hidden
          />
          Public trades filter active
        </p>
      ) : null}

      {showShareControls ? (
        <section className="space-y-2">
          <p className={dashV2Label}>Visibility</p>
          <button
            type="button"
            role="switch"
            aria-checked={showPublicOnly}
            onClick={onTogglePublicOnly}
            className={`flex h-[var(--tt-control-height)] w-full items-center justify-between rounded-[var(--tt-radius-md)] border px-3 text-[length:var(--tt-font-caption)] font-[number:var(--tt-weight-medium)] transition ${
              showPublicOnly
                ? "border-[color:var(--tt-accent)] bg-[color:var(--tt-selected)] text-[color:var(--tt-text-accent)]"
                : "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-secondary)] hover:bg-[color:var(--tt-surface-hover)]"
            }`}
          >
            <span>Public trades only</span>
            <span className="text-[color:var(--tt-text-muted)]">
              {showPublicOnly ? "On" : "Off"}
            </span>
          </button>
        </section>
      ) : (
        <p className={`${dashV2Label} text-[color:var(--tt-text-muted)]`}>
          No additional filters for this view.
        </p>
      )}

      {showShareControls && showPublicOnly ? (
        <button
          type="button"
          className="mt-3 w-full text-left text-[length:var(--tt-font-caption)] text-[color:var(--tt-text-link)] hover:underline"
          onClick={() => {
            if (showPublicOnly) onTogglePublicOnly()
          }}
        >
          Clear visibility filter
        </button>
      ) : null}
    </div>,
    document.body
  )
}