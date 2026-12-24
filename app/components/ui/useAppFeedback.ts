"use client"

import { useCallback } from "react"
import type { FeedbackPopupInput } from "./feedback-popup-types"
import { useToast } from "./ToastProvider"
import { useFeedbackPopup } from "./useFeedbackPopup"

/** Routine successes → toast; limits / imports / legal → blocking popup via presets. */
export function useAppFeedback() {
  const toast = useToast()
  const { showPopup, closePopup, feedbackModalProps } = useFeedbackPopup()

  const notifySuccess = useCallback(
    (message: string, title?: string) => {
      toast.success({ title: title ?? "Done", message })
    },
    [toast]
  )

  const notifyCopied = useCallback(
    (detail = "Copied to your clipboard.") => {
      toast.success({ title: "Copied", message: detail })
    },
    [toast]
  )

  const notifyError = useCallback(
    (
      message: string,
      options?: { title?: string; blocking?: boolean }
    ) => {
      const title = options?.title ?? "Something went wrong"
      if (options?.blocking) {
        showPopup({ type: "error", title, message, persist: true })
        return
      }
      toast.error({ title, message })
    },
    [showPopup, toast]
  )

  const showBlockingFeedback = useCallback(
    (input: FeedbackPopupInput) => {
      showPopup({ ...input, persist: input.persist ?? true })
    },
    [showPopup]
  )

  return {
    toast,
    showPopup,
    showBlockingFeedback,
    closePopup,
    feedbackModalProps,
    notifySuccess,
    notifyCopied,
    notifyError,
  }
}