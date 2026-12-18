"use client"

import type { ReactNode } from "react"
import { MOBILE_WEB_PAGE_PAD } from "@/lib/mobileWebPageSurface"

type MobileWebAppScaffoldProps = {
  /** In-page toolbar (account picker, filters) below global/shell chrome. */
  toolbar?: ReactNode
  children: ReactNode
  className?: string
  /** When false, main region does not add default horizontal inset (full-bleed routes). */
  inset?: boolean
}

/**
 * Shared mobile web page structure: optional toolbar + single scrollable main region.
 * Global navbar, tab bar, and banners are owned by WebAppChrome / Navbar.
 */
export default function MobileWebAppScaffold({
  toolbar,
  children,
  className = "",
  inset = true,
}: MobileWebAppScaffoldProps) {
  return (
    <div
      className={`flex min-h-0 w-full min-w-0 flex-1 flex-col ${className}`.trim()}
      data-tt-mobile-web-scaffold
    >
      {toolbar ? (
        <div className="shrink-0" data-tt-mobile-web-scaffold-toolbar>
          {toolbar}
        </div>
      ) : null}
      <main
        className={`tt-mobile-web-scaffold__main min-h-0 min-w-0 flex-1 overflow-x-hidden overscroll-y-contain${
          inset ? ` ${MOBILE_WEB_PAGE_PAD}` : ""
        }`}
        data-tt-mobile-web-scaffold-main
      >
        {children}
      </main>
    </div>
  )
}