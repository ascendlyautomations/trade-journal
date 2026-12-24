"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { usePathname } from "next/navigation"
import { ChevronRight, PanelLeft, Plus, Settings, User } from "lucide-react"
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
        collapsed
          ? " tt-desktop-sidebar__link--collapsed tt-desktop-sidebar__collapsed-tile"
          : ""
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
  const collapsedCreateRef = useRef<HTMLDivElement>(null)
  const [collapsedCreateOpen, setCollapsedCreateOpen] = useState(false)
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
    if (!collapsed) setCollapsedCreateOpen(false)
  }, [collapsed])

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
      className={`tt-desktop-sidebar fixed inset-y-0 left-0 z-[9000] flex w-[var(--tt-sidebar-width)] flex-col${
        collapsed ? " tt-desktop-sidebar--collapsed" : ""
      }`}
      aria-label="Primary"
    >
      <div
        className={`tt-desktop-sidebar__header flex h-[var(--tt-app-topbar-height)] shrink-0 items-center border-b border-[var(--tt-border)] ${
          collapsed ? "justify-center gap-0.5 px-1" : "gap-1 px-2.5"
        }`}
      >
        <IntentPrefetchLink
          href="/"
          className={`flex items-center rounded-md transition-colors ${
            collapsed
              ? "tt-desktop-sidebar__brand-mark shrink-0 justify-center p-0.5"
              : "tt-desktop-sidebar__brand min-w-0 flex-1 gap-2.5 px-1"
          }`}
          title="TradeTraxs homepage"
          aria-label="TradeTraxs homepage"
        >
          <Image
            src="/App_Logo.png"
            alt=""
            width={collapsed ? 24 : 30}
            height={collapsed ? 24 : 30}
            className={`shrink-0 object-contain ${
              collapsed ? "h-6 w-6" : "h-[30px] w-[30px]"
            }`}
            priority
          />
          {!collapsed ? (
            <span className="truncate text-sm font-semibold text-[var(--tt-text)]">
              TradeTraxs
            </span>
          ) : null}
        </IntentPrefetchLink>
        <button
          type="button"
          className={`tt-desktop-icon-btn shrink-0 ${
            collapsed
              ? "tt-desktop-sidebar__collapse-toggle tt-desktop-sidebar__collapse-toggle--compact"
              : "tt-desktop-sidebar__collapse-toggle"
          }`}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          onClick={() => onSetCollapsed(!collapsed)}
        >
          {collapsed ? (
            <ChevronRight className="h-4 w-4" aria-hidden />
          ) : (
            <PanelLeft className="h-4 w-4" aria-hidden />
          )}
        </button>
      </div>

      <div
        className={`pb-1 pt-1.5 ${
          collapsed ? "tt-desktop-sidebar__collapsed-pad" : "px-2"
        }`}
      >
        {collapsed ? (
          <div className="tt-desktop-sidebar__collapsed-slot">
            <div ref={collapsedCreateRef} className="relative">
              <button
                type="button"
                className="tt-desktop-sidebar__create-accent tt-desktop-sidebar__create-compact tt-desktop-sidebar__collapsed-tile"
                data-tt-tour-target="desktopNavCreate"
                data-tt-tour-prefer="compact"
                aria-expanded={collapsedCreateOpen}
                aria-haspopup="menu"
                aria-label="Create"
                onClick={() => setCollapsedCreateOpen((open) => !open)}
              >
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden />
              </button>
              <CreateHubMenu
                variant="navbar"
                hideTrigger
                open={collapsedCreateOpen}
                onOpenChange={setCollapsedCreateOpen}
                containerRef={collapsedCreateRef}
              />
            </div>
          </div>
        ) : (
          <CreateHubMenu
            variant="navbar"
            className="w-full"
            navTriggerClass={() => "tt-desktop-sidebar__create-accent w-full"}
          />
        )}
      </div>

      <nav
        className={`tt-desktop-sidebar__nav-scroll mt-1 min-h-0 flex-1 overflow-y-auto overscroll-y-contain pb-2 ${
          collapsed ? "tt-desktop-sidebar__collapsed-pad" : "px-2"
        }`}
      >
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
                  className="tt-desktop-sidebar__section-rule tt-desktop-sidebar__collapsed-slot my-2"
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
                    <li
                      key={item.id}
                      className={
                        collapsed
                          ? "tt-desktop-sidebar__collapsed-slot"
                          : undefined
                      }
                    >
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
            collapsed
              ? " tt-desktop-sidebar__link--collapsed tt-desktop-sidebar__collapsed-tile"
              : ""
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
            collapsed
              ? " tt-desktop-sidebar__link--collapsed tt-desktop-sidebar__collapsed-tile"
              : ""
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
