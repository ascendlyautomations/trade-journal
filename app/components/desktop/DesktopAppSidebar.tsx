"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { usePathname } from "next/navigation"
import { ChevronRight, PanelLeft, Settings, User } from "lucide-react"
import {
  DESKTOP_APP_NAV_SECTIONS,
  isDesktopNavItemActive,
  isOwnProfileNavPath,
  resolveDesktopNavItemHref,
  type DesktopNavItem,
} from "@/lib/desktopAppNavConfig"
import { useUserProfile } from "@/lib/useUserProfile"
import { profilePath } from "@/lib/profileRoutes"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { useProGate } from "@/lib/useProGate"
import CreateHubMenu from "@/app/components/create/CreateHubMenu"
import { getAdminCheckResultForUser } from "@/lib/adminUsers"
import { getSessionIsAdmin } from "@/lib/backendV2/sessionBootstrapCache.ts"
import { isBackendV2Enabled } from "@/lib/backendV2/flags.ts"
import { useAppNavBadges } from "@/lib/useAppNavBadges"
import { desktopNavTourTargetForItem } from "@/lib/contextualTour/desktopNavTourTargets"
import {
  CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT,
  type ContextualTourSidebarPrepareDetail,
} from "@/lib/contextualTour/sidebarBridge"
import { findTourTargetElement } from "@/lib/contextualTour/geometry"

type Props = {
  collapsed: boolean
  onSetCollapsed: (collapsed: boolean) => void
}

function NavLink({
  item,
  active,
  collapsed,
  badge,
  href,
  showProBadge,
}: {
  item: DesktopNavItem
  active: boolean
  collapsed: boolean
  badge?: number
  href: string
  showProBadge?: boolean
}) {
  const Icon = item.icon
  const label = collapsed ? item.label : item.label
  const tourTarget = desktopNavTourTargetForItem(item.id)
  return (
    <IntentPrefetchLink
      href={href}
      {...(tourTarget
        ? {
            "data-tt-tour-target": tourTarget,
            "data-tt-tour-prefer": "compact",
          }
        : {})}
      data-active={active ? "true" : "false"}
      className={`tt-desktop-sidebar__link relative${
        collapsed ? " tt-desktop-sidebar__link--collapsed" : ""
      }`}
      title={collapsed ? label : undefined}
      aria-label={label}
    >
      <Icon
        className={`shrink-0 ${
          collapsed ? "h-[21px] w-[21px]" : "h-[18px] w-[18px]"
        }`}
        strokeWidth={collapsed ? 2 : 1.75}
        aria-hidden
      />
      {!collapsed ? (
        showProBadge ? (
          <span className="flex min-w-0 flex-1 items-center gap-1.5">
            <span className="min-w-0 truncate">{label}</span>
            <span className="tt-desktop-sidebar__pro-badge">PRO</span>
          </span>
        ) : (
          <span className="min-w-0 truncate">{label}</span>
        )
      ) : null}
      {badge && badge > 0 ? (
        <span
          className={`min-w-[1.125rem] rounded-full bg-[var(--tt-accent)] px-1 text-center text-[10px] font-semibold leading-4 text-[var(--tt-on-accent)] ${
            collapsed
              ? "tt-desktop-sidebar__badge-collapsed"
              : "ml-auto"
          }`}
        >
          {badge > 9 ? "9+" : badge}
        </span>
      ) : null}
    </IntentPrefetchLink>
  )
}

export default function DesktopAppSidebar({ collapsed, onSetCollapsed }: Props) {
  const pathname = usePathname() ?? ""
  const { user, profile } = useUserProfile()
  const { showProLocks } = useProGate(profile)
  const profileHref = profile
    ? profilePath(profile)
    : user?.id
      ? profilePath({ id: user.id })
      : "/profile"
  const { unreadMessagesCount } = useAppNavBadges(user?.id)
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    if (!user?.id) {
      setIsAdmin(false)
      return
    }
    if (isBackendV2Enabled("session")) {
      const fromSession = getSessionIsAdmin(user.id)
      if (fromSession !== null) {
        setIsAdmin(fromSession)
        return
      }
    }
    let cancelled = false
    void getAdminCheckResultForUser(user.id, user.email).then((check) => {
      if (!cancelled) setIsAdmin(check.isAdmin)
    })
    return () => {
      cancelled = true
    }
  }, [user?.id, user?.email])

  useEffect(() => {
    function onPrepare(event: Event) {
      const detail = (event as CustomEvent<ContextualTourSidebarPrepareDetail>)
        .detail
      if (!detail?.target) return
      const el = findTourTargetElement(detail.target)
      el?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "auto" })
    }
    window.addEventListener(CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT, onPrepare)
    return () => {
      window.removeEventListener(CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT, onPrepare)
    }
  }, [])

  return (
    <aside
      className="tt-desktop-sidebar fixed inset-y-0 left-0 z-[9000] flex w-[var(--tt-sidebar-width)] flex-col"
      aria-label="Primary"
    >
      <div
        className={`flex h-[var(--tt-app-topbar-height)] shrink-0 items-center border-b border-[var(--tt-border)] ${
          collapsed ? "justify-center px-0" : "gap-2 px-2.5"
        }`}
      >
        {collapsed ? (
          <div className="flex w-full flex-col items-center gap-1 py-0.5">
            <IntentPrefetchLink
              href="/"
              className="tt-desktop-sidebar__brand-mark flex items-center justify-center rounded-md p-1"
              title="TradeTraxs homepage"
              aria-label="TradeTraxs homepage"
            >
              <Image
                src="/App_Logo.png"
                alt=""
                width={28}
                height={28}
                className="h-7 w-7 shrink-0 object-contain"
                priority
              />
            </IntentPrefetchLink>
            <button
              type="button"
              className="tt-desktop-icon-btn tt-desktop-sidebar__collapse-toggle"
              aria-label="Expand sidebar"
              onClick={() => onSetCollapsed(false)}
            >
              <ChevronRight className="h-[18px] w-[18px]" aria-hidden />
            </button>
          </div>
        ) : (
          <>
            <IntentPrefetchLink
              href="/"
              className={`tt-desktop-sidebar__brand flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1 py-0.5`}
              title="TradeTraxs homepage"
              aria-label="TradeTraxs homepage"
            >
              <Image
                src="/App_Logo.png"
                alt=""
                width={30}
                height={30}
                className="h-[30px] w-[30px] shrink-0 object-contain"
                priority
              />
              <span className="truncate text-sm font-semibold text-[var(--tt-text)]">
                TradeTraxs
              </span>
            </IntentPrefetchLink>
            <button
              type="button"
              className="tt-desktop-icon-btn shrink-0"
              aria-label="Collapse sidebar"
              onClick={() => onSetCollapsed(true)}
            >
              <PanelLeft className="h-4 w-4" aria-hidden />
            </button>
          </>
        )}
      </div>

      <div
        className={`pb-1 pt-1.5 ${collapsed ? "flex justify-center px-0" : "px-2"}`}
      >
        <CreateHubMenu
          variant="navbar"
          compactTrigger={collapsed}
          navTriggerClass={() => "tt-v2-btn-primary w-full"}
        />
      </div>

      <nav className="tt-desktop-sidebar__nav-scroll mt-1 min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 pb-2">
        {DESKTOP_APP_NAV_SECTIONS.map((section) => {
          const items = section.items.filter((item) => {
            if (item.adminOnly && !isAdmin) return false
            return true
          })
          if (items.length === 0) return null
          return (
            <div key={section.id} className="mb-2">
              {!collapsed ? (
                <div className="tt-desktop-sidebar__section-label px-1.5 pb-0.5 pt-1.5">
                  {section.label}
                </div>
              ) : (
                <div
                  className="tt-desktop-sidebar__section-rule my-2 border-t border-[var(--tt-border)]"
                  role="presentation"
                />
              )}
              <ul className="flex flex-col gap-0.5">
                {items.map((item) => {
                  const href = resolveDesktopNavItemHref(item, profileHref)
                  const active = isDesktopNavItemActive(pathname, item, {
                    ownProfileHref: profileHref,
                  })
                  const badge =
                    item.id === "messages"
                      ? unreadMessagesCount
                      : undefined
                  return (
                    <li key={item.id}>
                      <NavLink
                        item={item}
                        active={active}
                        collapsed={collapsed}
                        href={href}
                        badge={badge}
                        showProBadge={item.proOnly && showProLocks}
                      />
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </nav>

      <div
        className={`tt-desktop-sidebar__footer space-y-0.5 ${
          collapsed ? "tt-desktop-sidebar__footer--collapsed" : ""
        }`}
      >
        <IntentPrefetchLink
          href={profileHref}
          className={`tt-desktop-sidebar__link${
            collapsed ? " tt-desktop-sidebar__link--collapsed" : ""
          }`}
          data-tt-tour-target="desktopNavProfile"
          data-tt-tour-prefer="compact"
          data-active={
            isOwnProfileNavPath(pathname, profileHref) ? "true" : "false"
          }
          title={collapsed ? "Profile" : undefined}
          aria-label="Profile"
        >
          {profile?.avatar_url ? (
            <ProfileAvatarImg
              src={profile.avatar_url}
              alt=""
              className={`shrink-0 rounded-full object-cover ring-1 ring-[var(--tt-border)] ${
                collapsed ? "h-[21px] w-[21px]" : "h-[22px] w-[22px]"
              }`}
              displaySizePx={collapsed ? 42 : 44}
            />
          ) : (
            <User
              className={`shrink-0 ${
                collapsed ? "h-[21px] w-[21px]" : "h-[18px] w-[18px]"
              }`}
              strokeWidth={collapsed ? 2 : 1.75}
              aria-hidden
            />
          )}
          {!collapsed ? (
            <span className="truncate text-sm">
              {profile?.name ?? profile?.username ?? "Profile"}
            </span>
          ) : null}
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href="/settings"
          className={`tt-desktop-sidebar__link${
            collapsed ? " tt-desktop-sidebar__link--collapsed" : ""
          }`}
          data-tt-tour-target="desktopNavSettings"
          data-tt-tour-prefer="compact"
          data-active={pathname.startsWith("/settings") ? "true" : "false"}
          title={collapsed ? "Settings" : undefined}
        >
          <Settings
            className={`shrink-0 ${
              collapsed ? "h-[21px] w-[21px]" : "h-[18px] w-[18px]"
            }`}
            strokeWidth={collapsed ? 2 : 1.75}
            aria-hidden
          />
          {!collapsed ? <span>Settings</span> : null}
        </IntentPrefetchLink>
      </div>
    </aside>
  )
}
