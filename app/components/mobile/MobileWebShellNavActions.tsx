"use client"

import { useRouter } from "next/navigation"
import { Bell, Menu } from "lucide-react"
import { hapticLight } from "@/lib/nativeHaptics"
import { openMobileWebHamburgerMenu } from "@/lib/mobileWebShellEvents"
import { NAV_UNREAD_BADGE_ABSOLUTE } from "@/lib/navChromeStyles"

const ACTION_CLASS =
  "inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-chrome-foreground"

type MobileWebShellNavActionsProps = {
  showBell?: boolean
  unreadCount?: number
  onOpenNotifications?: () => void
}

/**
 * Hamburger + optional notifications when the fixed app navbar is hidden.
 */
export default function MobileWebShellNavActions({
  showBell = false,
  unreadCount = 0,
  onOpenNotifications,
}: MobileWebShellNavActionsProps) {
  const router = useRouter()
  const badgeText = unreadCount > 99 ? "99+" : String(unreadCount)

  return (
    <div className="flex shrink-0 items-center gap-0.5" data-tt-mobile-web-shell-nav-actions>
      <button
        type="button"
        className={ACTION_CLASS}
        aria-label="Open menu"
        onClick={() => {
          hapticLight("menu")
          openMobileWebHamburgerMenu()
        }}
      >
        <Menu className="h-6 w-6" strokeWidth={2} aria-hidden />
      </button>
      {showBell ? (
        <NotificationBellButton
          unreadCount={unreadCount}
          badgeText={badgeText}
          onOpen={() => {
            if (onOpenNotifications) {
              onOpenNotifications()
              return
            }
            hapticLight("notifications")
            router.push("/notifications")
          }}
        />
      ) : null}
    </div>
  )
}

function NotificationBellButton({
  unreadCount,
  badgeText,
  onOpen,
}: {
  unreadCount: number
  badgeText: string
  onOpen: () => void
}) {
  return (
    <div
      className={`relative ${ACTION_CLASS}`}
      role="button"
      tabIndex={0}
      aria-label="Notifications"
      data-tt-tour-target="dashboardNotifications"
      onClick={() => {
        hapticLight("notifications")
        onOpen()
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          hapticLight("notifications")
          onOpen()
        }
      }}
    >
      <Bell className="h-6 w-6" strokeWidth={1.9} aria-hidden />
      {unreadCount > 0 ? (
        <span
          className={`absolute right-1.5 top-1.5 min-w-[1rem] px-1 py-px text-center text-[10px] leading-tight tabular-nums ${NAV_UNREAD_BADGE_ABSOLUTE}`}
        >
          {badgeText}
        </span>
      ) : null}
    </div>
  )
}