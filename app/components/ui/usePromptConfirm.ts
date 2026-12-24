"use client"

import { useCallback, useState } from "react"
import type { ConfirmModalProps } from "./ConfirmModal"

type PendingConfirm = {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  destructive?: boolean
  onConfirm: () => void | Promise<void>
}

/**
 * Promise-style confirmation to replace window.confirm in event handlers.
 */
export function usePromptConfirm() {
  const [pending, setPending] = useState<PendingConfirm | null>(null)
  const [loading, setLoading] = useState(false)

  const ask = useCallback((options: PendingConfirm) => {
    setPending(options)
  }, [])

  const cancel = useCallback(() => {
    if (loading) return
    setPending(null)
  }, [loading])

  const confirm = useCallback(async () => {
    if (!pending || loading) return
    setLoading(true)
    try {
      await pending.onConfirm()
      setPending(null)
    } finally {
      setLoading(false)
    }
  }, [loading, pending])

  const confirmModalProps: ConfirmModalProps = {
    open: pending != null,
    title: pending?.title ?? "",
    description: pending?.description ?? "",
    confirmLabel: pending?.confirmLabel ?? "Confirm",
    cancelLabel: pending?.cancelLabel ?? "Cancel",
    destructive: pending?.destructive ?? false,
    loading,
    onCancel: cancel,
    onConfirm: confirm,
  }

  return { ask, confirmModalProps, confirmOpen: pending != null }
}