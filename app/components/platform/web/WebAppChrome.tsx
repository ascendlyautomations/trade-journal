"use client"

import { Suspense, useEffect, type ReactNode } from "react"
import { usePathname, useSearchParams } from "next/navigation"
import { useUserProfile } from "@/lib/useUserProfile"
import {
  isMobileWebCompactToolbarRoute,
  MOBILE_WEB_COMPACT_TOOLBAR_CLASS,
} from "@/lib/mobileWebCompactToolbar"
import MobileWebOpenInAppLink from "@/app/components/mobile/MobileWebOpenInAppLink"
import MobileWebTabBar from "@/app/components/mobile/MobileWebTabBar"
import MobileWebQuickTradeHost from "@/app/components/mobile/MobileWebQuickTradeHost"
import MobileWebGlobalUploadStatusBar from "@/app/components/mobile/upload/MobileWebGlobalUploadStatusBar"
import {
  mobileWebOpenInAppLink,
  shouldHideMobileWebOpenInAppBarForSession,
} from "@/lib/mobileWebOpenInApp"
import { syncMobileWebInAppHistory } from "@/lib/mobileWebInAppHistory"
import DesktopAuthenticatedShell from "@/app/components/desktop/DesktopAuthenticatedShell"

function MobileWebOpenInAppRoute() {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const search = searchParams.toString()
  const { user } = useUserProfile()
  const hasSession = Boolean(user) || pathname.startsWith("/demo")
  useEffect(() => {
    syncMobileWebInAppHistory(search ? `${pathname}?${search}` : pathname || "/")
  }, [pathname, search])
  if (shouldHideMobileWebOpenInAppBarForSession(hasSession, pathname || "/")) {
    return null
  }
  return (
    <MobileWebOpenInAppLink
      link={mobileWebOpenInAppLink(pathname || "/", search)}
      hideWhileClipsImmersive
    />
  )
}

/**
 * Web app chrome layout — identical to the previous AppChrome web branch
 * at 1024px+. Below that, phone shell adds a five-tab bar. Secondary titles live in the Navbar.
 */
export default function WebAppChrome({
  children,
  desktopSidebarShell = false,
}: {
  children: ReactNode
  desktopSidebarShell?: boolean
}) {
  const pathname = usePathname() || "/"
  const { user } = useUserProfile()
  const hasSession = Boolean(user) || pathname.startsWith("/demo")

  useEffect(() => {
    if (desktopSidebarShell) return
    const root = document.documentElement
    const compact = isMobileWebCompactToolbarRoute(pathname, hasSession)
    root.classList.toggle(MOBILE_WEB_COMPACT_TOOLBAR_CLASS, compact)
    return () => {
      root.classList.remove(MOBILE_WEB_COMPACT_TOOLBAR_CLASS)
    }
  }, [pathname, hasSession, desktopSidebarShell])

  const inner = (
    <>
      <MobileWebGlobalUploadStatusBar />
      <Suspense fallback={null}>
        <MobileWebOpenInAppRoute />
      </Suspense>
      {children}
    </>
  )

  if (desktopSidebarShell) {
    return (
      <>
        <DesktopAuthenticatedShell>{inner}</DesktopAuthenticatedShell>
        <MobileWebQuickTradeHost />
      </>
    )
  }

  return (
    <>
      {/* Navbar mounted by PlatformChrome via PlatformNavbar */}
      <div
        data-tt-app=""
        className="flex w-full flex-col pt-[var(--app-header-offset)] max-lg:pt-[calc(var(--app-header-offset)+var(--app-global-upload-offset,0px))] max-lg:pb-[calc(var(--app-tab-bar-offset)+var(--app-live-session-chrome-offset,0px))]"
      >
        {inner}
      </div>
      <MobileWebTabBar />
      <MobileWebQuickTradeHost />
    </>
  )
}
