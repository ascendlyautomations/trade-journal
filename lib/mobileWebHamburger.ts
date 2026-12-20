import { isCreateHubPath } from "./createRoutes.ts"
import { isAppAddTradePath } from "./addTradePath.ts"

export type MobileWebHamburgerSection =
  | "create"
  | "journal"
  | "community"
  | "trading-tools"
  | "progress"
  | "account"
  | "support"

const JOURNAL_PREFIXES = [
  "/dashboard",
  "/trades",
  "/trade/",
  "/calendar",
  "/scorecard",
  "/psychology/analytics",
  "/check-in-history",
] as const

const TRADING_TOOLS_PREFIXES = [
  "/analytics",
  "/withdrawals",
  "/prop-firm-expenses",
  "/analyst",
  "/psychology/coach",
  "/backtest",
  "/vault",
] as const

const PROGRESS_PREFIXES = ["/achievements", "/streaks"] as const

const COMMUNITY_PREFIXES = [
  "/community",
  "/trade-rooms",
  "/leaderboard",
  "/explore",
  "/room/",
] as const

const ACCOUNT_PREFIXES = [
  "/settings",
  "/notifications",
  "/referrals",
  "/affiliate",
  "/payouts",
] as const

const SUPPORT_PREFIXES = [
  "/help",
  "/privacy",
  "/terms",
  "/feature-requests",
] as const

function matchesPrefix(pathname: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) =>
    prefix.endsWith("/")
      ? pathname.startsWith(prefix)
      : pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}

/**
 * Which hamburger accordion should auto-expand for the current route.
 * Primary desktop destinations (Dashboard, Trades, Feed, Profile, Messages)
 * return null so they stay top-level.
 */
export function resolveMobileWebHamburgerSection(
  pathname: string
): MobileWebHamburgerSection | null {
  if (isCreateHubPath(pathname) || isAppAddTradePath(pathname)) {
    return "create"
  }
  if (matchesPrefix(pathname, JOURNAL_PREFIXES)) return "journal"
  if (matchesPrefix(pathname, COMMUNITY_PREFIXES)) return "community"
  if (matchesPrefix(pathname, TRADING_TOOLS_PREFIXES)) return "trading-tools"
  if (matchesPrefix(pathname, PROGRESS_PREFIXES)) return "progress"
  if (matchesPrefix(pathname, ACCOUNT_PREFIXES)) return "account"
  if (matchesPrefix(pathname, SUPPORT_PREFIXES)) return "support"
  return null
}
