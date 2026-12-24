"use client"

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import Toast from "./Toast"
import type { ToastInput, ToastItem, ToastType } from "./toast-types"

const DEFAULT_DURATION = 4500
const ERROR_DURATION = 5500

type ToastContextValue = {
  toast: (input: ToastInput) => string
  success: (
    messageOrInput: string | ToastInput,
    duration?: number
  ) => string
  error: (messageOrInput: string | ToastInput, duration?: number) => string
  info: (messageOrInput: string | ToastInput, duration?: number) => string
  warning: (messageOrInput: string | ToastInput, duration?: number) => string
  dismiss: (id: string) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

function newToastId() {
  return `toast-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function normalizeInput(
  messageOrInput: string | ToastInput,
  type: ToastType,
  duration?: number
): ToastInput {
  if (typeof messageOrInput === "string") {
    return { message: messageOrInput, type, duration }
  }
  return {
    ...messageOrInput,
    type: messageOrInput.type ?? type,
    duration: messageOrInput.duration ?? duration,
  }
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }, [])

  const push = useCallback((input: ToastInput) => {
    const id = newToastId()
    const type = input.type ?? "info"
    const duration =
      input.duration ??
      (type === "error" ? ERROR_DURATION : DEFAULT_DURATION)
    const item: ToastItem = {
      id,
      title: input.title,
      message: input.message,
      type,
      duration,
    }
    setToasts((prev) => [...prev.slice(-4), item])
    return id
  }, [])

  const typed =
    (type: ToastType, defaultDuration: number) =>
    (messageOrInput: string | ToastInput, duration?: number) =>
      push(
        normalizeInput(messageOrInput, type, duration ?? defaultDuration)
      )

  const value = useMemo<ToastContextValue>(
    () => ({
      toast: (input) => push(input),
      success: typed("success", DEFAULT_DURATION),
      error: typed("error", ERROR_DURATION),
      info: typed("info", DEFAULT_DURATION),
      warning: typed("warning", DEFAULT_DURATION),
      dismiss,
    }),
    [push, dismiss]
  )

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-[10120] flex flex-col items-center gap-2 p-4 pb-[max(1rem,calc(var(--safe-area-bottom)+var(--app-tab-bar-height,0px)))] sm:inset-x-auto sm:right-4 sm:bottom-4 sm:items-end sm:p-0 sm:pb-[max(1rem,var(--safe-area-bottom))]"
      >
        {toasts.map((t) => (
          <Toast key={t.id} toast={t} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    throw new Error("useToast must be used within ToastProvider")
  }
  return ctx
}