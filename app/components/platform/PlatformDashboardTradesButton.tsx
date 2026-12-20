"use client"

import Link from "next/link"
import { TrendingUp } from "lucide-react"
import { NATIVE_IOS_PAGE_HEADER_ACTION_CLASS } from "@/app/components/platform/PlatformPageHeader"
import { hapticLight } from "@/lib/nativeHaptics"
import { MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS } from "@/lib/mobileWebDashboardToolbar"
import { useMaxMdViewport } from "@/lib/useMaxMdViewport"
import { usePlatformPresentation } from "./usePlatformPresentation"

/**
 * Dashboard header trades shortcut (native + phone web compact toolbar).
 */
export default function PlatformDashboardTradesButton() {
  const { isNativeIos } = usePlatformPresentation()
  const phoneWeb = useMaxMdViewport() && !isNativeIos
  if (!isNativeIos && !phoneWeb) return null

  return (
    <Link
      href="/trades"
      aria-label="Trades"
      title="Trades"
      className={
        isNativeIos
          ? NATIVE_IOS_PAGE_HEADER_ACTION_CLASS
          : MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS
      }
      onClick={() => hapticLight("trades")}
    >
      <TrendingUp className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
    </Link>
  )
}
