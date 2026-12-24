"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  SETTINGS_V2_HOLD_TO_DELETE,
  SETTINGS_V2_HOLD_TO_DELETE_FILL,
} from "@/app/components/settings/settingsV2Chrome"

const HOLD_MS = 5000

type HoldToPermanentlyDeleteButtonProps = {
  disabled?: boolean
  processing?: boolean
  onHoldComplete: () => void
}

/**
 * Five-second continuous press (matches iOS HoldToPermanentlyDeleteControl).
 * Release, blur, visibility loss, or pointer cancel resets progress immediately.
 */
export default function HoldToPermanentlyDeleteButton({
  disabled = false,
  processing = false,
  onHoldComplete,
}: HoldToPermanentlyDeleteButtonProps) {
  const [progress, setProgress] = useState(0)
  const [holding, setHolding] = useState(false)
  const holdStartRef = useRef<number | null>(null)
  const rafRef = useRef<number | null>(null)
  const completedRef = useRef(false)
  const pointerActiveRef = useRef(false)
  const keyHoldRef = useRef(false)

  const cancelHold = useCallback(() => {
    holdStartRef.current = null
    pointerActiveRef.current = false
    keyHoldRef.current = false
    if (rafRef.current != null) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    setHolding(false)
    if (!processing) {
      setProgress(0)
    }
  }, [processing])

  const tick = useCallback(() => {
    const start = holdStartRef.current
    if (start == null) return
    const elapsed = Date.now() - start
    const next = Math.min(1, elapsed / HOLD_MS)
    setProgress(next)
    if (next >= 1 && !completedRef.current) {
      completedRef.current = true
      holdStartRef.current = null
      if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
      setHolding(false)
      setProgress(1)
      onHoldComplete()
      return
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [onHoldComplete])

  const beginHold = useCallback(() => {
    if (disabled || processing || completedRef.current) return
    if (holdStartRef.current != null) return
    completedRef.current = false
    holdStartRef.current = Date.now()
    setHolding(true)
    setProgress(0)
    rafRef.current = requestAnimationFrame(tick)
  }, [disabled, processing, tick])

  useEffect(() => {
    if (!processing) {
      completedRef.current = false
      setProgress(0)
      setHolding(false)
    }
  }, [processing])

  useEffect(() => {
    return () => {
      if (rafRef.current != null) cancelAnimationFrame(rafRef.current)
    }
  }, [])

  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden) cancelHold()
    }
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [cancelHold])

  const blocked = disabled || processing
  const secondsLeft =
    holding && progress < 1
      ? Math.max(1, Math.ceil(((1 - progress) * HOLD_MS) / 1000))
      : 5

  const label = processing
    ? "Deleting…"
    : holding
      ? "Keep holding"
      : "Hold 5 Seconds to Delete"

  return (
    <div
      role="button"
      tabIndex={blocked ? -1 : 0}
      aria-disabled={blocked}
      aria-busy={processing}
      aria-label="Hold five seconds to permanently delete account"
      aria-live="polite"
      data-testid="settings.delete-account.hold"
      className={SETTINGS_V2_HOLD_TO_DELETE}
      onPointerDown={(e) => {
        if (blocked || e.button !== 0) return
        e.preventDefault()
        pointerActiveRef.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        beginHold()
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId)
        }
        if (pointerActiveRef.current) {
          pointerActiveRef.current = false
          if (!completedRef.current) cancelHold()
        }
      }}
      onPointerCancel={() => {
        pointerActiveRef.current = false
        if (!completedRef.current) cancelHold()
      }}
      onClick={(e) => e.preventDefault()}
      onBlur={() => {
        if (keyHoldRef.current || pointerActiveRef.current) {
          if (!completedRef.current) cancelHold()
        }
      }}
      onKeyDown={(e) => {
        if (blocked) return
        if (e.key !== "Enter" && e.key !== " ") return
        e.preventDefault()
        if (e.repeat) return
        keyHoldRef.current = true
        beginHold()
      }}
      onKeyUp={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return
        e.preventDefault()
        keyHoldRef.current = false
        if (!completedRef.current) cancelHold()
      }}
    >
      <span
        aria-hidden
        className={SETTINGS_V2_HOLD_TO_DELETE_FILL}
        style={{ width: `${Math.max(progress * 100, progress > 0 ? 0.5 : 0)}%` }}
      />
      <span className="tt-settings-v2-hold-to-delete__label">
        <span>{label}</span>
        {holding && !processing ? (
          <span className="tt-settings-v2-hold-to-delete__countdown">
            {secondsLeft} second{secondsLeft === 1 ? "" : "s"} remaining
          </span>
        ) : null}
      </span>
    </div>
  )
}