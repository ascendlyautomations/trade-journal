"use client"

import { useSyncExternalStore } from "react"
import { usePathname } from "next/navigation"
import { shouldRenderGlobalAppNavbar } from "@/lib/appNavbarShell"
import { isAuthenticatedAppUser } from "@/lib/marketingAccess"
import { isGuestExploreViewer } from "@/lib/guestExplore"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { useUserProfile } from "@/lib/useUserProfile"
import { usePlatformPresentation } from "@/app/components/platform/usePlatformPresentation"
import { DESKTOP_APP_SHELL_MEDIA } from "@/lib/mobileWebShellBreakpoint"
import { isAdminAppPath } from "@/lib/adminPath"

const DESKTOP_SHELL_MQ = DESKTOP_APP_SHELL_MEDIA

function subscribeMq(listener: () => void) {
  if (typeof window === "undefined") return () => {}
  const mq = window.matchMedia(DESKTOP_SHELL_MQ)
  const handler = () => listener()
  mq.addEventListener("change", handler)
  return () => mq.removeEventListener("change", handler)
}

function getMqSnapshot(): boolean {
  if (typeof window === "undefined") return false
  return window.matchMedia(DESKTOP_SHELL_MQ).matches
}

function getMqServerSnapshot(): boolean {
  return false
}

/**
 * True when authenticated web should use the desktop sidebar shell (lg / 1024px+, not native iOS).
 */
export function useDesktopAppShell(): boolean {
  const pathname = usePathname()
  const { user, loading } = useUserProfile()
  const { isNativeIos } = usePlatformPresentation()
  const mdUp = useSyncExternalStore(subscribeMq, getMqSnapshot, getMqServerSnapshot)

  if (isNativeIos) return false
  if (!mdUp) return false
  if (isAdminAppPath(pathname)) return false
  if (!shouldRenderGlobalAppNavbar(pathname)) return false
  if (isDemoModeActive()) return false
  if (loading && !user) return false
  if (!user || !isAuthenticatedAppUser(user)) return false
  if (isGuestExploreViewer(user)) return false
  return true
}