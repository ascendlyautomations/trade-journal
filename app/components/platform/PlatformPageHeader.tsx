"use client"

import type { ReactNode } from "react"
import MobileWebShellNavActions from "@/app/components/mobile/MobileWebShellNavActions"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { usePlatformPresentation } from "./usePlatformPresentation"
import NativeIosPageHeader, {
  type NativeIosPageHeaderProps,
} from "./native/NativeIosPageHeader"

export type PlatformPageHeaderProps = NativeIosPageHeaderProps & {
  /**
   * Web-only fallback. When provided on web, rendered as-is.
   * Native iOS always uses the standardized header chrome.
   */
  children?: ReactNode
  /** Menu + bell on journal compact routes (global navbar hidden). */
  shellNavActions?: boolean
  shellNavBell?: boolean
  shellNavUnreadCount?: number
}

/**
 * Standard page header adapter.
 * Native iOS: shared compact header. Web: existing children (or null).
 */
export default function PlatformPageHeader({
  children,
  title,
  leftContent,
  rightActions,
  sticky,
  className,
  shellNavActions = false,
  shellNavBell = false,
  shellNavUnreadCount = 0,
}: PlatformPageHeaderProps) {
  const { isNativeIos } = usePlatformPresentation()
  const mobileShell = useMobileWebShellViewport() && !isNativeIos

  if (!isNativeIos) {
    if (children != null) return <>{children}</>
    if (
      mobileShell &&
      (leftContent != null || rightActions != null || (title != null && title !== ""))
    ) {
      return (
        <header
          data-tt-mobile-dashboard-toolbar
          className={`flex h-11 min-w-0 items-center gap-1 overflow-hidden lg:hidden${
            className ? ` ${className}` : ""
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center overflow-hidden">
            {leftContent != null ? (
              leftContent
            ) : (
              <h2 className="sr-only">{title}</h2>
            )}
          </div>
          {rightActions ? (
            <div className="flex shrink-0 items-center gap-0.5">{rightActions}</div>
          ) : null}
          {shellNavActions ? (
            <MobileWebShellNavActions
              showBell={shellNavBell}
              unreadCount={shellNavUnreadCount}
            />
          ) : null}
        </header>
      )
    }
    return null
  }

  return (
    <NativeIosPageHeader
      title={title}
      leftContent={leftContent}
      rightActions={rightActions}
      sticky={sticky}
      className={className}
    />
  )
}

export { NATIVE_IOS_PAGE_HEADER_ACTION_CLASS } from "./native/NativeIosPageHeader"
