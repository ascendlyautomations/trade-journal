"use client"

import { useSyncExternalStore } from "react"
import { useRouter, usePathname } from "next/navigation"
import { resolveDesktopShellPageTitle } from "@/lib/desktopShellPageTitle"
import {
  getSettingsShellTitle,
  subscribeSettingsShellTitle,
} from "@/lib/settings/settingsShellTitle"
import { useAppNavBadges } from "@/lib/useAppNavBadges"
import { useUserProfile } from "@/lib/useUserProfile"
import GettingStartedMobileEntry from "@/app/components/GettingStartedMobileEntry"
import AppAccountDropdown from "@/app/components/shell/AppAccountDropdown"
import { Bell } from "lucide-react"

export default function DesktopAppTopBar() {
  const pathname = usePathname() ?? ""
  const router = useRouter()
  const { user } = useUserProfile()
  const { unreadNotificationsCount } = useAppNavBadges(user?.id)
  useSyncExternalStore(subscribeSettingsShellTitle, getSettingsShellTitle, () => null)
  const settingsChromeTitle =
    pathname === "/settings" || pathname.startsWith("/settings/")
      ? getSettingsShellTitle()
      : null
  const title = settingsChromeTitle ?? resolveDesktopShellPageTitle(pathname)

  return (
    <header className="tt-desktop-topbar sticky top-0 z-[8000] flex shrink-0 items-center gap-3 px-4 md:px-6">
      <div className="min-w-0 flex-1">
        {title ? (
          <h1 className="tt-desktop-topbar__title truncate">{title}</h1>
        ) : (
          <span className="sr-only">TradeTraxs</span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <div
          data-tt-tour-target="dashboardGettingStarted"
          data-tt-tour-prefer="compact"
          className="inline-flex shrink-0"
        >
          <GettingStartedMobileEntry placement="desktop-nav" />
        </div>
        <button
          type="button"
          className="tt-desktop-icon-btn relative"
          aria-label={
            unreadNotificationsCount > 0
              ? `Notifications, ${unreadNotificationsCount} unread`
              : "Notifications"
          }
          onClick={() => router.push("/notifications")}
        >
          <Bell className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden />
          {unreadNotificationsCount > 0 ? (
            <span className="absolute right-1 top-1 min-w-[1rem] rounded-full bg-[var(--tt-accent)] px-1 text-center text-[10px] font-semibold leading-4 text-[var(--tt-on-accent)]">
              {unreadNotificationsCount > 9 ? "9+" : unreadNotificationsCount}
            </span>
          ) : null}
        </button>
        <AppAccountDropdown align="right" />
      </div>
    </header>
  )
}