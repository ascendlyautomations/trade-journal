"use client"

import { SlidersHorizontal } from "lucide-react"
import { MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS } from "@/lib/mobileWebDashboardToolbar"

type MobileWebFilterTriggerProps = {
  onClick: () => void
  activeCount?: number
  ariaLabel?: string
  className?: string
}

export default function MobileWebFilterTrigger({
  onClick,
  activeCount = 0,
  ariaLabel = "Filters",
  className = "",
}: MobileWebFilterTriggerProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
      className={`relative ${MOBILE_WEB_DASHBOARD_TOOLBAR_ACTION_CLASS}${className ? ` ${className}` : ""}`}
    >
      <SlidersHorizontal className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
      {activeCount > 0 ? (
        <span
          className="absolute right-0.5 top-0.5 h-2 w-2 rounded-full bg-[color:var(--tt-accent)]"
          aria-hidden
        />
      ) : null}
    </button>
  )
}