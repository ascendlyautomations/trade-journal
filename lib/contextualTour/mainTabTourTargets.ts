import type { ContextualTourTargetId } from "./types"

const MAIN_TAB_BY_NAV_ITEM_ID: Readonly<Record<string, ContextualTourTargetId>> =
  {
    dashboard: "mainTabHome",
    feed: "mainTabFeed",
    messages: "mainTabMessages",
    "profile-community": "mainTabProfile",
  }

export function mainTabTourTargetForNavItem(
  navItemId: string
): ContextualTourTargetId | undefined {
  return MAIN_TAB_BY_NAV_ITEM_ID[navItemId]
}

export function isMainTabTourTarget(
  target: ContextualTourTargetId
): target is
  | "mainTabHome"
  | "mainTabFeed"
  | "mainTabCreate"
  | "mainTabMessages"
  | "mainTabProfile" {
  return (
    target === "mainTabHome" ||
    target === "mainTabFeed" ||
    target === "mainTabCreate" ||
    target === "mainTabMessages" ||
    target === "mainTabProfile"
  )
}