import type { LucideIcon } from "lucide-react"
import {
  BarChart3,
  Calendar,
  ChartLine,
  Compass,
  FileSpreadsheet,
  LayoutDashboard,
  LineChart,
  MessageSquare,
  Radio,
  Receipt,
  Settings,
  Sparkles,
  Trophy,
  User,
  Users,
  Wallet,
} from "lucide-react"

export type DesktopNavItem = {
  id: string
  label: string
  href: string
  icon: LucideIcon
  proOnly?: boolean
  adminOnly?: boolean
  matchPrefixes?: string[]
  /** Active only when pathname matches the signed-in owner's profile route. */
  navKind?: "own-profile"
}

export type DesktopNavSection = {
  id: string
  label: string
  items: DesktopNavItem[]
}

const journalItems: DesktopNavItem[] = [
  {
    id: "dashboard",
    label: "Dashboard",
    href: "/dashboard",
    icon: LayoutDashboard,
    matchPrefixes: ["/dashboard"],
  },
  {
    id: "trades",
    label: "Trades",
    href: "/trades",
    icon: ChartLine,
    matchPrefixes: ["/trades", "/trade/"],
  },
  {
    id: "calendar",
    label: "Calendar",
    href: "/calendar",
    icon: Calendar,
    matchPrefixes: ["/calendar"],
  },
  {
    id: "scorecard",
    label: "Scorecard & Rules",
    href: "/scorecard",
    icon: BarChart3,
    matchPrefixes: ["/scorecard"],
  },
]

const communityItems: DesktopNavItem[] = [
  {
    id: "feed",
    label: "Feed",
    href: "/feed",
    icon: Users,
    matchPrefixes: ["/feed", "/post/", "/reel/", "/story/"],
  },
  {
    id: "profile-community",
    label: "Profile",
    href: "/profile",
    icon: User,
    navKind: "own-profile",
  },
  {
    id: "explore",
    label: "Explore",
    href: "/explore",
    icon: Compass,
    matchPrefixes: ["/explore"],
  },
  {
    id: "messages",
    label: "Messages",
    href: "/messages",
    icon: MessageSquare,
    matchPrefixes: ["/messages"],
  },
  {
    id: "community",
    label: "Trade Rooms",
    href: "/community",
    icon: Radio,
    matchPrefixes: ["/community", "/room/", "/trade-rooms"],
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    href: "/leaderboard",
    icon: Trophy,
    matchPrefixes: ["/leaderboard"],
  },
  {
    id: "vault",
    label: "Vault",
    href: "/vault",
    icon: Wallet,
    matchPrefixes: ["/vault"],
  },
]

const analyticsToolsItems: DesktopNavItem[] = [
  {
    id: "analyst",
    label: "AI Analyst",
    href: "/analyst",
    icon: Sparkles,
    proOnly: true,
    matchPrefixes: ["/analyst"],
  },
  {
    id: "psychology-analytics",
    label: "Psychology Analytics",
    href: "/psychology/analytics",
    icon: LineChart,
    matchPrefixes: ["/psychology/analytics"],
  },
  {
    id: "psychology-coach",
    label: "Psychology Coach",
    href: "/psychology/coach",
    icon: Sparkles,
    proOnly: true,
    matchPrefixes: ["/psychology/coach"],
  },
  {
    id: "backtest",
    label: "Backtesting",
    href: "/backtest",
    icon: LineChart,
    proOnly: true,
    matchPrefixes: ["/backtest"],
  },
]

const propFinancesItems: DesktopNavItem[] = [
  {
    id: "propfirm",
    label: "Prop Firm",
    href: "/analytics/propfirm",
    icon: Wallet,
    proOnly: true,
    matchPrefixes: ["/analytics/propfirm"],
  },
  {
    id: "payouts",
    label: "Trading Payouts",
    href: "/withdrawals",
    icon: Wallet,
    matchPrefixes: ["/withdrawals"],
  },
  {
    id: "expense-tracker",
    label: "Expense Tracker",
    href: "/prop-firm-expenses",
    icon: Receipt,
    matchPrefixes: ["/prop-firm-expenses"],
  },
]

const progressDataItems: DesktopNavItem[] = [
  {
    id: "achievements",
    label: "Achievements",
    href: "/achievements",
    icon: Trophy,
    matchPrefixes: ["/achievements"],
  },
  {
    id: "streaks",
    label: "Streaks",
    href: "/streaks",
    icon: Trophy,
    matchPrefixes: ["/streaks"],
  },
  {
    id: "import",
    label: "Import Trades",
    href: "/import",
    icon: FileSpreadsheet,
    matchPrefixes: ["/import", "/csv-support"],
  },
]

const accountItems: DesktopNavItem[] = [
  {
    id: "admin",
    label: "Admin",
    href: "/admin",
    icon: Settings,
    adminOnly: true,
    matchPrefixes: ["/admin"],
  },
]

export const DESKTOP_APP_NAV_SECTIONS: DesktopNavSection[] = [
  { id: "journal", label: "Journal", items: journalItems },
  { id: "community", label: "Community", items: communityItems },
  {
    id: "analytics-tools",
    label: "Analytics & Tools",
    items: analyticsToolsItems,
  },
  { id: "prop-finances", label: "Prop & Finances", items: propFinancesItems },
  {
    id: "progress-data",
    label: "Progress & Data",
    items: progressDataItems,
  },
  { id: "account", label: "Account", items: accountItems },
]

export function isOwnProfileNavPath(
  pathname: string,
  ownProfileHref: string
): boolean {
  const path = pathname.split("?")[0] ?? pathname
  const own = ownProfileHref.split("?")[0] ?? ownProfileHref

  if (
    path === "/profile/insights" ||
    path.startsWith("/profile/insights/")
  ) {
    return true
  }

  if (!own || own === "/profile") {
    return path === "/profile"
  }
  if (path === own || path.startsWith(`${own}/`)) return true
  if (path === "/profile" && own.startsWith("/profile/")) return true
  return false
}

export function resolveDesktopNavItemHref(
  item: DesktopNavItem,
  ownProfileHref: string | null | undefined
): string {
  if (item.navKind === "own-profile" && ownProfileHref) {
    return ownProfileHref
  }
  return item.href
}

export function isDesktopNavItemActive(
  pathname: string,
  item: DesktopNavItem,
  context?: { ownProfileHref?: string }
): boolean {
  const path = pathname.split("?")[0] ?? pathname

  if (item.navKind === "own-profile") {
    const own = context?.ownProfileHref
    if (!own) return path === "/profile"
    return isOwnProfileNavPath(path, own)
  }

  if (path === item.href || path.startsWith(`${item.href}/`)) return true
  if (item.id === "settings" && item.href === "/settings") {
    return path === "/settings" || path.startsWith("/settings/")
  }
  for (const prefix of item.matchPrefixes ?? []) {
    if (prefix.endsWith("/")) {
      if (path.startsWith(prefix)) return true
    } else if (path === prefix || path.startsWith(`${prefix}/`)) {
      return true
    }
  }
  return false
}

/** Unique nav item ids (sidebar list + config integrity). */
export function collectDesktopNavItemIds(
  sections: DesktopNavSection[] = DESKTOP_APP_NAV_SECTIONS
): string[] {
  return sections.flatMap((section) => section.items.map((item) => item.id))
}