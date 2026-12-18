"use client"

import type { ReactNode } from "react"
import { useMaxMdViewport } from "@/lib/useMaxMdViewport"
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
}: PlatformPageHeaderProps) {
  const { isNativeIos } = usePlatformPresentation()
  const phoneWeb = useMaxMdViewport() && !isNativeIos

  if (!isNativeIos) {
    if (children != null) return <>{children}</>
    if (
      phoneWeb &&
      (leftContent != null || rightActions != null || (title != null && title !== ""))
    ) {
      return (
        <header
          data-tt-mobile-dashboard-toolbar
          className={`flex h-11 min-w-0 items-center gap-2 md:hidden${
            className ? ` ${className}` : ""
          }`}
        >
          <div className="flex min-w-0 flex-1 items-center">
            {leftContent != null ? (
              leftContent
            ) : (
              <h2 className="sr-only">{title}</h2>
            )}
          </div>
          {rightActions ? (
            <div className="flex shrink-0 items-center gap-1">{rightActions}</div>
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
