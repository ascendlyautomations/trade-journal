"use client"

import { useSyncExternalStore } from "react"
import {
  DESKTOP_APP_SHELL_MEDIA,
  MOBILE_WEB_SHELL_MEDIA,
} from "./mobileWebShellBreakpoint.ts"

function subscribe(listener: () => void) {
  if (typeof window === "undefined") return () => {}
  const mql = window.matchMedia(MOBILE_WEB_SHELL_MEDIA)
  mql.addEventListener("change", listener)
  return () => mql.removeEventListener("change", listener)
}

function getMobileShellSnapshot(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(MOBILE_WEB_SHELL_MEDIA).matches
}

function getMobileShellServerSnapshot(): boolean {
  return false
}

/** True when the coordinated mobile web shell should be active (web, &lt; 1024px). */
export function useMobileWebShellViewport(): boolean {
  return useSyncExternalStore(
    subscribe,
    getMobileShellSnapshot,
    getMobileShellServerSnapshot
  )
}

export function subscribeDesktopShellMq(listener: () => void) {
  if (typeof window === "undefined") return () => {}
  const mq = window.matchMedia(DESKTOP_APP_SHELL_MEDIA)
  mq.addEventListener("change", listener)
  return () => mq.removeEventListener("change", listener)
}

export function getDesktopShellMqSnapshot(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(DESKTOP_APP_SHELL_MEDIA).matches
}

export function getDesktopShellMqServerSnapshot(): boolean {
  return false
}