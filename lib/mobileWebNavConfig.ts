import type { LucideIcon } from "lucide-react"
import {
  Activity,
  BarChart3,
  Bell,
  CreditCard,
  Gift,
  Settings,
  Share2,
  Users,
} from "lucide-react"
import {
  DESKTOP_APP_NAV_SECTIONS,
  type DesktopNavItem,
  type DesktopNavSection,
  isDesktopNavItemActive,
  resolveDesktopNavItemHref,
} from "./desktopAppNavConfig.ts"
import { resolveMobileWebHamburgerSection } from "./mobileWebHamburger.ts"

export type MobileWebNavBuildContext = {
  pathname: string
  ownProfileHref: string | null
  isAdmin: boolean
  affiliateMenuItem: { label: string; href: string }
}

export type MobileWebNavLinkItem = {
  id: string
  label: string
  href: string
  icon: LucideIcon
  proOnly?: boolean
  active: boolean
}

export type MobileWebNavSectionModel = {
  id: string
  label: string
  icon: LucideIcon
  items: MobileWebNavLinkItem[]
  childActive: boolean
}

export type MobileWebQuickAccessItem =
  | {
      kind: "link"
      id: string
      label: string
      href: string
      icon: LucideIcon
      active: boolean
    }
  | {
      kind: "notifications"
      id: "notifications"
      label: string
      icon: LucideIcon
      active: boolean
      unreadCount: number
    }

const SECTION_ACCORDION_ICONS: Record<string, LucideIcon> = {
  journal: BarChart3,
  community: Users,
  "trading-tools": Activity,
  progress: BarChart3,
  account: Settings,
}

function resolveItem(
  item: DesktopNavItem,
  ctx: MobileWebNavBuildContext
): MobileWebNavLinkItem {
  const href = resolveDesktopNavItemHref(item, ctx.ownProfileHref)
  return {
    id: item.id,
    label: item.label,
    href,
    icon: item.icon,
    proOnly: item.proOnly,
    active: isDesktopNavItemActive(ctx.pathname, item, {
      ownProfileHref: ctx.ownProfileHref ?? undefined,
    }),
  }
}

function filterItem(item: DesktopNavItem, ctx: MobileWebNavBuildContext): boolean {
  if (item.adminOnly && !ctx.isAdmin) return false
  return true
}

/** Desktop sidebar footer destinations plus billing — not duplicated in DESKTOP_APP_NAV_SECTIONS items. */
function mobileAccountExtensionItems(
  ctx: MobileWebNavBuildContext
): MobileWebNavLinkItem[] {
  const path = ctx.pathname.split("?")[0] ?? ctx.pathname
  return [
    {
      id: "settings",
      label: "Settings",
      href: "/settings",
      icon: Settings,
      active: path === "/settings" || path.startsWith("/settings/"),
    },
    {
      id: "billing",
      label: "Billing / Subscription",
      href: "/settings#subscription",
      icon: CreditCard,
      active: false,
    },
    {
      id: "affiliate",
      label: ctx.affiliateMenuItem.label,
      href: ctx.affiliateMenuItem.href,
      icon: Gift,
      active:
        path.startsWith("/affiliate") ||
        path === "/payouts" ||
        path.startsWith("/payouts/"),
    },
    {
      id: "referrals",
      label: "Referrals",
      href: "/referrals",
      icon: Share2,
      active: path === "/referrals" || path.startsWith("/referrals/"),
    },
  ]
}

export function buildMobileWebQuickAccess(
  ctx: MobileWebNavBuildContext,
  unreadCount: number
): MobileWebQuickAccessItem[] {
  const path = ctx.pathname.split("?")[0] ?? ctx.pathname
  return [
    {
      kind: "link",
      id: "settings-quick",
      label: "Settings",
      href: "/settings",
      icon: Settings,
      active: path === "/settings" || path.startsWith("/settings/"),
    },
    {
      kind: "notifications",
      id: "notifications",
      label: "Notifications",
      icon: Bell,
      active: path === "/notifications" || path.startsWith("/notifications/"),
      unreadCount,
    },
  ]
}

export function buildMobileWebNavSections(
  ctx: MobileWebNavBuildContext
): MobileWebNavSectionModel[] {
  const sections: MobileWebNavSectionModel[] = []

  for (const section of DESKTOP_APP_NAV_SECTIONS) {
    const items = section.items
      .filter((item) => filterItem(item, ctx))
      .map((item) => resolveItem(item, ctx))

    if (section.id === "account") {
      items.push(
        ...mobileAccountExtensionItems(ctx).filter(
          (row) => row.id !== "settings"
        )
      )
    }

    const childActive = items.some((item) => item.active)
    sections.push({
      id: section.id,
      label: section.label,
      icon: SECTION_ACCORDION_ICONS[section.id] ?? Settings,
      items,
      childActive,
    })
  }

  return sections
}

/** All hrefs reachable from desktop sidebar primary nav (sections + settings footer). */
export function collectDesktopSidebarDestinationHrefs(
  ctx: Pick<MobileWebNavBuildContext, "ownProfileHref" | "isAdmin" | "affiliateMenuItem">
): string[] {
  const hrefs = new Set<string>()
  for (const section of DESKTOP_APP_NAV_SECTIONS) {
    for (const item of section.items) {
      if (item.adminOnly && !ctx.isAdmin) continue
      hrefs.add(resolveDesktopNavItemHref(item, ctx.ownProfileHref))
    }
  }
  hrefs.add("/settings")
  hrefs.add(ctx.affiliateMenuItem.href)
  hrefs.add("/referrals")
  return [...hrefs].sort()
}

/** Hrefs exposed in the phone hamburger (sections + standalone Settings). */
export function collectMobileWebHamburgerDestinationHrefs(
  ctx: MobileWebNavBuildContext
): string[] {
  const hrefs = new Set<string>(["/settings", "/"])
  for (const section of buildMobileWebNavSections(ctx)) {
    for (const item of section.items) {
      const base = item.href.split("#")[0] ?? item.href
      hrefs.add(base)
    }
  }
  hrefs.add("/help")
  hrefs.add("/feature-requests")
  hrefs.add("/privacy")
  hrefs.add("/terms")
  return [...hrefs].sort()
}

export function defaultMobileWebHamburgerOpenSection(
  pathname: string
): string | null {
  return resolveMobileWebHamburgerSection(pathname)
}

/** Support accordion still uses legacy id. */
export const MOBILE_WEB_HAMBURGER_SUPPORT_SECTION_ID = "support"

export const MOBILE_WEB_HAMBURGER_CREATE_SECTION_ID = "create"

export function desktopNavSectionById(id: string): DesktopNavSection | undefined {
  return DESKTOP_APP_NAV_SECTIONS.find((section) => section.id === id)
}