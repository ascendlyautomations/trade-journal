"use client"

import {
  UI_TOAST_BASE,
  UI_TOAST_DISMISS,
  UI_TOAST_ERROR,
  UI_TOAST_INFO,
  UI_TOAST_SUCCESS,
  UI_TOAST_WARNING,
} from "@/lib/uiPrimitiveStyles"
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  X,
  XCircle,
} from "lucide-react"
import { useEffect, useState } from "react"
import type { ToastItem } from "./toast-types"
import { cn } from "./cn"
import { FEEDBACK_ICON_ACCENT } from "./feedbackChrome"

const typeStyles: Record<ToastItem["type"], string> = {
  success: UI_TOAST_SUCCESS,
  error: UI_TOAST_ERROR,
  info: UI_TOAST_INFO,
  warning: UI_TOAST_WARNING,
}

function ToastIcon({ type }: { type: ToastItem["type"] }) {
  const className = `h-5 w-5 shrink-0 ${FEEDBACK_ICON_ACCENT[type]}`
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

type ToastProps = {
  toast: ToastItem
  onDismiss: (id: string) => void
}

export default function Toast({ toast, onDismiss }: ToastProps) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const enter = requestAnimationFrame(() => setVisible(true))
    return () => cancelAnimationFrame(enter)
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => onDismiss(toast.id), toast.duration)
    return () => window.clearTimeout(timer)
  }, [toast.id, toast.duration, onDismiss])

  const title =
    toast.title?.trim() ||
    (toast.type === "success"
      ? "Done"
      : toast.type === "error"
        ? "Error"
        : toast.type === "warning"
          ? "Notice"
          : "Info")

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(
        UI_TOAST_BASE,
        typeStyles[toast.type],
        visible ? "translate-y-0 opacity-100" : "translate-y-2 opacity-0"
      )}
    >
      <ToastIcon type={toast.type} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold leading-snug text-[color:var(--tt-text)]">
          {title}
        </p>
        {toast.message ? (
          <p className="mt-0.5 text-xs leading-relaxed text-[color:var(--tt-text-secondary)]">
            {toast.message}
          </p>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => onDismiss(toast.id)}
        className={cn(UI_TOAST_DISMISS, "text-[color:var(--tt-text-muted)]")}
        aria-label="Dismiss notification"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  )
}