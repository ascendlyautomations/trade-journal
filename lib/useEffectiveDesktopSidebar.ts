"use client"

import { useCallback, useEffect, useSyncExternalStore } from "react"
import {
  getDesktopSidebarCollapsedServerSnapshot,
  getDesktopSidebarCollapsedSnapshot,
  setDesktopSidebarCollapsed,
  subscribeDesktopSidebarCollapsed,
} from "@/lib/desktopSidebarPreference"

/** Below this width (and ≥768), sidebar is temporarily collapsed without changing user preference. */
export const DESKTOP_SIDEBAR_RESPONSIVE_MAX_PX = 1023
export const DESKTOP_SHELL_MIN_PX = 768

function subscribeResponsiveMq(listener: () => void) {
  if (typeof window === "undefined") return () => {}
  const mq = window.matchMedia(
  `(max-width: ${DESKTOP_SIDEBAR_RESPONSIVE_MAX_PX}px) and (min-width: ${DESKTOP_SHELL_MIN_PX}px)`
  )
  const handler = () => listener()
  mq.addEventListener("change", handler)
  return () => mq.removeEventListener("change", handler)
}

function getResponsiveMqSnapshot(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(
    `(max-width: ${DESKTOP_SIDEBAR_RESPONSIVE_MAX_PX}px) and (min-width: ${DESKTOP_SHELL_MIN_PX}px)`
  ).matches
}

function getResponsiveMqServerSnapshot(): boolean {
  return false
}

export function useEffectiveDesktopSidebar() {
  const userCollapsed = useSyncExternalStore(
    subscribeDesktopSidebarCollapsed,
    getDesktopSidebarCollapsedSnapshot,
    getDesktopSidebarCollapsedServerSnapshot
  )
  const responsiveCollapsed = useSyncExternalStore(
    subscribeResponsiveMq,
    getResponsiveMqSnapshot,
    getResponsiveMqServerSnapshot
  )

  const collapsed = userCollapsed || responsiveCollapsed

  const setCollapsed = useCallback(
    (next: boolean) => {
      if (responsiveCollapsed && !next) {
        return
      }
      setDesktopSidebarCollapsed(next)
    },
    [responsiveCollapsed]
  )

  useEffect(() => {
    if (typeof document === "undefined") return
    const root = document.documentElement
    if (responsiveCollapsed) {
      root.setAttribute("data-tt-sidebar-responsive", "1")
    } else {
      root.removeAttribute("data-tt-sidebar-responsive")
    }
  }, [responsiveCollapsed])

  return {
    collapsed,
    userCollapsed,
    responsiveOverride: responsiveCollapsed,
    setCollapsed,
  }
}