import type { FeedbackPopupInput } from "@/app/components/ui/feedback-popup-types"
import type { ToastInput } from "@/app/components/ui/toast-types"
import { GETTING_STARTED_INTRO_POPUP_TITLE } from "@/lib/gettingStartedIntro"
import { ONBOARDING_COMPLETE_POPUP_TITLE } from "@/lib/gettingStartedOnboardingComplete"
import { csvImportLimitMessage } from "@/lib/csvImportGate"
import {
  FREE_PLAN_DAILY_DM_LIMIT_MESSAGE,
  FREE_PLAN_DAILY_DM_LIMIT_TITLE,
} from "@/lib/freePlanMessagingLimits"
import { FREE_PLAN_ACCOUNT_LIMIT_MESSAGE } from "@/lib/tradingAccounts"

import { GETTING_STARTED_PROGRESS_POPUP_TITLE } from "@/lib/gettingStartedProgressToast"

export { GETTING_STARTED_PROGRESS_POPUP_TITLE } from "@/lib/gettingStartedProgressToast"

export function persistentError(
  title: string,
  message: string
): FeedbackPopupInput {
  return { type: "error", title, message, persist: true }
}

export function persistentWarning(
  title: string,
  message: string
): FeedbackPopupInput {
  return { type: "warning", title, message, persist: true }
}

export function persistentSuccess(
  title: string,
  message: string
): FeedbackPopupInput {
  return { type: "success", title, message, persist: true }
}

export const feedbackPresets = {
  csvSubscriptionLimit: (daysUntilNextImport?: number): FeedbackPopupInput =>
    persistentWarning(
      "CSV Import Unavailable",
      csvImportLimitMessage(daysUntilNextImport)
    ),

  csvImportUnavailable: (daysUntilNextImport?: number): FeedbackPopupInput =>
    persistentWarning(
      "CSV Import Unavailable",
      csvImportLimitMessage(daysUntilNextImport)
    ),

  accountLimit: (): FeedbackPopupInput =>
    persistentWarning("Account Limit Reached", FREE_PLAN_ACCOUNT_LIMIT_MESSAGE),

  accountLocked: (): FeedbackPopupInput =>
    persistentError(
      "Account Limit Reached",
      FREE_PLAN_ACCOUNT_LIMIT_MESSAGE
    ),

  directMessageLimitReached: (): FeedbackPopupInput =>
    persistentError(
      FREE_PLAN_DAILY_DM_LIMIT_TITLE,
      FREE_PLAN_DAILY_DM_LIMIT_MESSAGE
    ),

  importFailed: (detail: string): FeedbackPopupInput =>
    persistentError("Import Failed", detail),

  invalidTradeDate: (): FeedbackPopupInput =>
    persistentError(
      "Invalid Trade Date",
      "Please select a date that is today or earlier."
    ),

  csvImportFutureTradeDate: (): FeedbackPopupInput =>
    persistentError(
      "Invalid Trade Date",
      "One or more trades contain a date in the future. Please correct the dates and try again."
    ),

  invalidStartedTradingDate: (): FeedbackPopupInput =>
    persistentError(
      "Invalid Started Trading Date",
      "Please select a date that is today or earlier."
    ),

  importSuccess: (importedCount: number, skipped = 0): FeedbackPopupInput => {
    let message = `${importedCount} trade${importedCount === 1 ? "" : "s"} imported successfully. They are private by default. Edit a trade to make it public.`
    if (skipped > 0) {
      message += ` ${skipped} row(s) were skipped.`
    }
    return persistentSuccess("Import Complete", message)
  },

  missingRequiredInformation: (detail: string): FeedbackPopupInput =>
    persistentError("Missing Required Information", detail),

  singleTradeCsvDetected: (
    onContinue?: () => void
  ): FeedbackPopupInput => ({
    type: "info",
    title: "Single Trade Detected",
    message:
      "We found one trade in your CSV. We've opened Quick Trade so you can quickly review and save it.",
    persist: true,
    dismissLabel: "Got it",
    onDismiss: onContinue,
  }),

  tradeSaveSuccess: (): FeedbackPopupInput =>
    persistentSuccess("Trade Saved", "Your trade was saved successfully."),

  profileSaveSuccess: (): FeedbackPopupInput =>
    persistentSuccess("Profile Updated", "Your profile was saved successfully."),

  postPublished: (): FeedbackPopupInput =>
    persistentSuccess(
      "Post Published",
      "Your post is now visible on your profile and in the community feed."
    ),

  reelPublished: (): FeedbackPopupInput =>
    persistentSuccess(
      "Clip Published",
      "Your clip is now visible on your profile."
    ),

  roomLinkCopied: (): FeedbackPopupInput =>
    persistentSuccess(
      "Link Copied",
      "Room invite link copied to clipboard."
    ),

  contentLinkCopied: (): FeedbackPopupInput =>
    persistentSuccess("Link Copied", "Link copied to clipboard."),

  gettingStartedIntro: (): FeedbackPopupInput => ({
    type: "info",
    title: GETTING_STARTED_INTRO_POPUP_TITLE,
    message:
      "Your dashboard includes a Getting Started checklist to help you set up TradeTraxs.\n\nComplete tasks like logging trades, following traders, and joining rooms. Progress is saved to your account.",
    persist: true,
    dismissLabel: "Got it",
  }),

  gettingStartedProgress: (
    completedCount: number,
    totalCount: number,
    taskLabel: string
  ): FeedbackPopupInput =>
    persistentSuccess(
      GETTING_STARTED_PROGRESS_POPUP_TITLE,
      `${completedCount}/${totalCount} Complete\n\nCompleted:\n${taskLabel}`
    ),

  onboardingComplete: (): FeedbackPopupInput => ({
    type: "success",
    title: ONBOARDING_COMPLETE_POPUP_TITLE,
    message:
      "Congratulations!\n\nYou have completed all Getting Started tasks and are ready to get the most out of TradeTraxs.",
    persist: true,
    dismissLabel: "Continue Logging",
  }),

  subscriptionCheckoutFailed: (detail: string): FeedbackPopupInput =>
    persistentError("Checkout Failed", detail),
}

/** Non-blocking toast payloads for routine mutations (prefer over success popups). */
export const feedbackToast = {
  roomLinkCopied: (): ToastInput => ({
    title: "Link copied",
    message: "Room invite link copied to clipboard.",
    type: "success",
  }),
  contentLinkCopied: (): ToastInput => ({
    title: "Link copied",
    message: "Link copied to clipboard.",
    type: "success",
  }),
  channelSaved: (): ToastInput => ({
    title: "Channel saved",
    message: "Your channel settings were updated.",
    type: "success",
  }),
  profileSaved: (): ToastInput => ({
    title: "Profile updated",
    message: "Your profile was saved successfully.",
    type: "success",
  }),
  tradeSaved: (): ToastInput => ({
    title: "Trade saved",
    message: "Your trade was saved successfully.",
    type: "success",
  }),
  postPublished: (): ToastInput => ({
    title: "Post published",
    message: "Your post is now visible on your profile and in the community feed.",
    type: "success",
  }),
  reelPublished: (): ToastInput => ({
    title: "Clip published",
    message: "Your clip is now visible on your profile.",
    type: "success",
  }),
  storyUploaded: (): ToastInput => ({
    title: "Story posted",
    message: "Your story is now live.",
    type: "success",
  }),
  copied: (): ToastInput => ({
    title: "Copied",
    message: "Copied to your clipboard.",
    type: "success",
  }),
}
