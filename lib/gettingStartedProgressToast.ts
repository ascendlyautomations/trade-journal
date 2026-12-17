import type { FeedbackPopupInput } from "@/app/components/ui/feedback-popup-types"

export const GETTING_STARTED_PROGRESS_POPUP_TITLE = "Getting Started Progress"

export function isGettingStartedStepProgressPopup(
  popup: FeedbackPopupInput
): boolean {
  return popup.title === GETTING_STARTED_PROGRESS_POPUP_TITLE
}

/** Non-blocking toast copy for a completed checklist task. */
export function toastMessageForGettingStartedProgress(
  popup: FeedbackPopupInput
): string {
  const task = popup.message.split("Completed:\n")[1]?.trim()
  if (task) return `Getting Started — ${task}`
  const prefix = popup.message.split("\n\n")[0]
  return prefix || "Getting Started task complete"
}