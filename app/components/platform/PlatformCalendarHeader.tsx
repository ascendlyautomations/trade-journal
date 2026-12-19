"use client"

import type { ReactNode } from "react"
import NativeIosCalendarHeader, {
  type NativeIosCalendarHeaderProps,
} from "./native/NativeIosCalendarHeader"
import { usePlatformPresentation } from "./usePlatformPresentation"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useUserProfile } from "@/lib/useUserProfile"
import { useSocialNotificationUnreadCount } from "@/lib/useSocialNotificationUnreadCount"

export type PlatformCalendarHeaderProps = NativeIosCalendarHeaderProps

/**
 * Calendar page chrome adapter.
 * Native iOS: compact sticky filter header. Web: null (page filters unchanged).
 */
export default function PlatformCalendarHeader(
  props: PlatformCalendarHeaderProps
) {
  const { isNativeIos } = usePlatformPresentation()
  const phoneWeb = useMobileWebShellViewport() && !isNativeIos
  const { user } = useUserProfile()
  const { count: shellNavUnreadCount } = useSocialNotificationUnreadCount(user?.id)
  if (!isNativeIos && !phoneWeb) return null
  return (
    <div
      data-tt-mobile-calendar-toolbar={phoneWeb ? "" : undefined}
      className={phoneWeb ? "lg:hidden" : undefined}
    >
      <NativeIosCalendarHeader
        {...props}
        shellNavActions={phoneWeb}
        shellNavBell={phoneWeb}
        shellNavUnreadCount={shellNavUnreadCount}
      />
    </div>
  )
}

/**
 * In-flow Calendar account/mode filters for web (desktop + mobile Safari).
 * Hidden on native iOS where the same controls live in PlatformCalendarHeader.
 */
export function PlatformCalendarFilters({
  children,
}: {
  children: ReactNode
}) {
  const { isNativeIos } = usePlatformPresentation()
  if (isNativeIos) return null
  return <>{children}</>
}
