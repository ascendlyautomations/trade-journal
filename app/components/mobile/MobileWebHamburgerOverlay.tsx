"use client"

import type { ReactNode } from "react"

type Props = {
  open: boolean
  onClose: () => void
  children: ReactNode
}

/**
 * Phone-web hamburger layer (Feed reference): menu scrolls between the fixed app
 * navbar and the tab bar; backdrop sits beneath the navbar chrome.
 */
export default function MobileWebHamburgerOverlay({
  open,
  onClose,
  children,
}: Props) {
  if (!open) return null

  return (
    <>
      <button
        type="button"
        className="tt-mobile-web-hamburger-backdrop fixed inset-x-0 z-[9997] bg-black/45 lg:hidden"
        style={{
          top: "var(--app-header-offset)",
          bottom: "var(--app-tab-bar-offset)",
        }}
        aria-label="Close menu"
        onClick={onClose}
      />
      <div
        className="tt-mobile-web-hamburger-panel fixed inset-x-0 z-[9998] overflow-y-auto overscroll-y-contain border-t border-chrome-border bg-chrome text-chrome-foreground lg:hidden"
        style={{
          top: "var(--app-header-offset)",
          bottom: "var(--app-tab-bar-offset)",
        }}
      >
        <div className="px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] text-sm">
          {children}
        </div>
      </div>
    </>
  )
}