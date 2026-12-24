"use client"

import { UI_FEEDBACK_MODAL_DISMISS } from "@/lib/uiPrimitiveStyles"
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
} from "lucide-react"
import { useEffect, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { cn } from "./cn"
import {
  FEEDBACK_DIALOG_BACKDROP_CLASS,
  FEEDBACK_DIALOG_PANEL_CLASS,
  FEEDBACK_DIALOG_SCRIM_CLASS,
  FEEDBACK_ICON_ACCENT,
} from "./feedbackChrome"
import { useModalScrollLock } from "./modalLayout"
import type { FeedbackPopupType } from "./feedback-popup-types"

/** Above workflow modals; below toast stack. */
export const FEEDBACK_MODAL_OVERLAY_CLASS = FEEDBACK_DIALOG_BACKDROP_CLASS

export type FeedbackModalProps = {
  isOpen: boolean
  message: string
  type?: FeedbackPopupType
  title?: string
  onClose: () => void
  dismissLabel?: string
  overlayClassName?: string
}

function FeedbackTypeIcon({ type }: { type: FeedbackPopupType }) {
  const className = `h-6 w-6 shrink-0 ${FEEDBACK_ICON_ACCENT[type]}`
  switch (type) {
    case "success":
      return <CheckCircle2 className={className} strokeWidth={2} aria-hidden />
    case "error":
      return <XCircle className={className} strokeWidth={2} aria-hidden />
    case "warning":
      return (
        <AlertTriangle className={className} strokeWidth={2} aria-hidden />
      )
    default:
      return <Info className={className} strokeWidth={2} aria-hidden />
  }
}

function defaultTitle(type: FeedbackPopupType): string {
  switch (type) {
    case "success":
      return "Success"
    case "error":
      return "Something went wrong"
    case "warning":
      return "Please review"
    default:
      return "Notice"
  }
}

/** Blocking acknowledgment dialog — neutral surface, semantic icon accent. */
export default function FeedbackModal({
  isOpen,
  message,
  type = "success",
  title,
  onClose,
  dismissLabel = "OK",
  overlayClassName,
}: FeedbackModalProps) {
  const [mounted, setMounted] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const dismissRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()
  const descId = useId()
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  useModalScrollLock(isOpen)

  useEffect(() => {
    setMounted(true)
  }, [])

  useEffect(() => {
    if (!isOpen) return
    restoreFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    const focusTimer = window.requestAnimationFrame(() => {
      dismissRef.current?.focus()
    })
  }, [isOpen])

  useEffect(() => {
    if (isOpen) return
    const el = restoreFocusRef.current
    restoreFocusRef.current = null
    if (el && typeof el.focus === "function") {
      window.requestAnimationFrame(() => el.focus())
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [isOpen, onClose])

  if (
    process.env.NODE_ENV !== "production" &&
    isOpen &&
    title === "Getting Started Progress"
  ) {
    console.log("[getting-started] FeedbackModal render", { isOpen, title })
  }

  if (!isOpen || !mounted) return null

  const heading = title?.trim() || defaultTitle(type)

  return createPortal(
    <div className={cn(FEEDBACK_DIALOG_BACKDROP_CLASS, overlayClassName)}>
      <div
        className={FEEDBACK_DIALOG_SCRIM_CLASS}
        aria-hidden
        onClick={onClose}
      />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className={cn(FEEDBACK_DIALOG_PANEL_CLASS, "relative z-10")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex gap-3">
          <FeedbackTypeIcon type={type} />
          <div className="min-w-0 flex-1">
            <h2
              id={titleId}
              className="text-base font-semibold text-[color:var(--tt-text)]"
            >
              {heading}
            </h2>
            <p
              id={descId}
              className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[color:var(--tt-text-secondary)]"
            >
              {message}
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end">
          <button
            ref={dismissRef}
            type="button"
            onClick={onClose}
            className={UI_FEEDBACK_MODAL_DISMISS}
          >
            {dismissLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}