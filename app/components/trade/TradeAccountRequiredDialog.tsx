"use client"

import { createPortal } from "react-dom"
import {
  OVERLAY_BACKDROP_SCRIM_CLASS,
  OVERLAY_BODY_TEXT_SECONDARY,
  OVERLAY_MODAL_CENTER_CLASS,
  OVERLAY_PANEL_COMPACT_CLASS,
  OVERLAY_PANEL_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY } from "@/lib/uiPrimitiveStyles"

type Props = {
  open: boolean
  onClose: () => void
}

export default function TradeAccountRequiredDialog({ open, onClose }: Props) {
  if (!open || typeof document === "undefined") return null

  return createPortal(
    <div
      className={`${OVERLAY_MODAL_CENTER_CLASS} z-[10060]`}
      role="presentation"
      onClick={onClose}
    >
      <div className={OVERLAY_BACKDROP_SCRIM_CLASS} aria-hidden />
      <div
        role="dialog"
        aria-modal
        aria-labelledby="trade-account-required-title"
        className={OVERLAY_PANEL_COMPACT_CLASS}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="trade-account-required-title" className={OVERLAY_PANEL_TITLE_CLASS}>
          Select an Account
        </h2>
        <p className={`${OVERLAY_BODY_TEXT_SECONDARY} mb-4 mt-2`}>
          Choose or create an account before logging a trade.
        </p>
        <button
          type="button"
          onClick={onClose}
          className={`${UI_BUTTON_PRIMARY} w-full rounded-[var(--tt-radius-md)] px-4 py-2.5 text-sm font-semibold`}
        >
          Got it
        </button>
      </div>
    </div>,
    document.body
  )
}