import { DESKTOP_APP_NAV_SECTIONS } from "@/lib/desktopAppNavConfig"
import type { ContextualTourTargetId } from "./types"

/** Desktop sidebar nav item id → tour spotlight target (compact link). */
const DESKTOP_NAV_TOUR_TARGETS: Readonly<Record<string, ContextualTourTargetId>> =
  {
    dashboard: "desktopNavDashboard",
    trades: "desktopNavTrades",
    calendar: "desktopNavCalendar",
    scorecard: "desktopNavScorecard",
    "psychology-analytics": "desktopNavPsychologyAnalytics",
    propfirm: "desktopNavPropFirm",
    payouts: "desktopNavPayouts",
    "expense-tracker": "desktopNavExpenseTracker",
    analyst: "desktopNavAnalyst",
    "psychology-coach": "desktopNavPsychologyCoach",
    backtest: "desktopNavBacktest",
    feed: "desktopNavFeed",
    "profile-community": "desktopNavProfile",
    messages: "desktopNavMessages",
    community: "desktopNavTradeRooms",
    explore: "desktopNavExplore",
  }

export function desktopNavTourTargetForItem(
  navItemId: string
): ContextualTourTargetId | undefined {
  return DESKTOP_NAV_TOUR_TARGETS[navItemId]
}

export function isDesktopSidebarTourTarget(target: ContextualTourTargetId): boolean {
  return target.startsWith("desktopNav")
}

const TOUR_TARGET_NAV_ITEM_ID: Readonly<Partial<Record<ContextualTourTargetId, string>>> =
  {
    desktopNavDashboard: "dashboard",
    desktopNavProfile: "profile-community",
    desktopNavTrades: "trades",
    desktopNavCalendar: "calendar",
    desktopNavScorecard: "scorecard",
    desktopNavPsychologyAnalytics: "psychology-analytics",
    desktopNavPropFirm: "propfirm",
    desktopNavPayouts: "payouts",
    desktopNavExpenseTracker: "expense-tracker",
    desktopNavAnalyst: "analyst",
    desktopNavPsychologyCoach: "psychology-coach",
    desktopNavBacktest: "backtest",
    desktopNavFeed: "feed",
    desktopNavMessages: "messages",
    desktopNavTradeRooms: "community",
    desktopNavExplore: "explore",
  }

const NAV_ITEM_HAMBURGER_SECTION: Readonly<Record<string, string>> =
  Object.fromEntries(
    DESKTOP_APP_NAV_SECTIONS.flatMap((section) =>
      section.items.map((item) => [item.id, section.id])
    )
  )

/** Mobile hamburger accordion to open so a desktop-nav tour target can measure. */
export function hamburgerSectionForTourTarget(
  target: ContextualTourTargetId
): string | null {
  if (target === "desktopNavProfile" || target === "desktopNavSettings") {
    return null
  }
  const itemId = TOUR_TARGET_NAV_ITEM_ID[target]
  if (!itemId) return null
  return NAV_ITEM_HAMBURGER_SECTION[itemId] ?? null
}