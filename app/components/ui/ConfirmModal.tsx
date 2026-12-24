"use client"

import { useEffect, useRef } from "react"
import Modal from "./Modal"
import { cn } from "./cn"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import NativeIosPlatformDialog from "@/app/components/platform/native/NativeIosPlatformDialog"
import {
  FEEDBACK_DESTRUCTIVE_BUTTON_CLASS,
  FEEDBACK_PRIMARY_BUTTON_CLASS,
  FEEDBACK_SECONDARY_BUTTON_CLASS,
} from "./feedbackChrome"

export type ConfirmModalProps = {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  loading?: boolean
  loadingLabel?: string
  destructive?: boolean
  onCancel: () => void
  onConfirm: () => void | Promise<void>
}

function ConfirmActions({
  confirmLabel,
  cancelLabel,
  loading,
  loadingLabel,
  destructive,
  onCancel,
  onConfirm,
}: {
  confirmLabel: string
  cancelLabel: string
  loading: boolean
  loadingLabel: string
  destructive: boolean
  onCancel: () => void
  onConfirm: () => void | Promise<void>
}) {
  return (
    <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end sm:gap-3">
      <button
        type="button"
        disabled={loading}
        onClick={onCancel}
        className={cn(
          FEEDBACK_SECONDARY_BUTTON_CLASS,
          "inline-flex min-h-10 items-center justify-center rounded-[var(--tt-radius-md)] px-4 py-2 text-sm font-semibold disabled:opacity-50"
        )}
      >
        {cancelLabel}
      </button>
      <button
        type="button"
        disabled={loading}
        onClick={() => void onConfirm()}
        className={cn(
          destructive
            ? FEEDBACK_DESTRUCTIVE_BUTTON_CLASS
            : FEEDBACK_PRIMARY_BUTTON_CLASS,
          "inline-flex min-h-10 items-center justify-center rounded-[var(--tt-radius-md)] px-4 py-2 text-sm font-semibold disabled:opacity-50"
        )}
      >
        {loading ? loadingLabel : confirmLabel}
      </button>
    </div>
  )
}

/** Confirmation dialog — cancel left, confirm right; destructive uses tt-v2-btn-destructive. */
export default function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  loading = false,
  loadingLabel = "Please wait…",
  destructive = false,
  onCancel,
  onConfirm,
}: ConfirmModalProps) {
  const { isNativeIos } = usePlatformPresentation()
  const wasOpenRef = useRef(false)
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      void import("@/lib/nativeHaptics").then(({ hapticWarning }) => {
        hapticWarning(destructive ? "confirm-destructive" : "confirm")
      })
    }
    wasOpenRef.current = open
  }, [open, destructive])

  const actions = (
    <ConfirmActions
      confirmLabel={confirmLabel}
      cancelLabel={cancelLabel}
      loading={loading}
      loadingLabel={loadingLabel}
      destructive={destructive}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  )

  if (isNativeIos) {
    return (
      <NativeIosPlatformDialog
        open={open}
        onClose={loading ? () => {} : onCancel}
        title={title}
        closeDisabled={loading}
        showCloseButton={!loading}
        footer={actions}
      >
        <p className="text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
          {description}
        </p>
      </NativeIosPlatformDialog>
    )
  }

  return (
    <Modal
      open={open}
      onClose={loading ? () => {} : onCancel}
      closeDisabled={loading}
      title={title}
      size="sm"
      panelClassName="border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)]"
      footer={actions}
    >
      <p className="text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
        {description}
      </p>
    </Modal>
  )
}