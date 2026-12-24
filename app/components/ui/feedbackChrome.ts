import type { FeedbackPopupType } from "./feedback-popup-types"
import type { ToastType } from "./toast-types"

/** Shared destructive confirm — matches livestream / general voice controls. */
export const FEEDBACK_DESTRUCTIVE_BUTTON_CLASS = "tt-v2-btn-destructive"

export const FEEDBACK_PRIMARY_BUTTON_CLASS = "tt-v2-btn-primary"

export const FEEDBACK_SECONDARY_BUTTON_CLASS = "tt-v2-btn-secondary"

export const FEEDBACK_DIALOG_PANEL_CLASS =
  "tt-pres-overlay-panel relative w-full max-w-md rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-5 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] sm:p-6"

export const FEEDBACK_DIALOG_BACKDROP_CLASS =
  "tt-pres-overlay-backdrop fixed inset-0 z-[10060] flex items-center justify-center p-4 pt-[max(1rem,var(--safe-area-top))] pb-[max(1rem,var(--safe-area-bottom))]"

export const FEEDBACK_DIALOG_SCRIM_CLASS =
  "tt-pres-overlay-scrim absolute inset-0 ui-theme-backdrop"

export const FEEDBACK_ICON_ACCENT: Record<
  FeedbackPopupType | ToastType,
  string
> = {
  success: "text-[color:var(--tt-positive)]",
  error: "text-[color:var(--tt-negative)]",
  warning: "text-[color:var(--tt-warning,var(--tt-accent))]",
  info: "text-[color:var(--tt-accent)]",
}