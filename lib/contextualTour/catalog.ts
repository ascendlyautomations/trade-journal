import type { ContextualTourDefinition, ContextualTourStep } from "./types"
import { countsTowardProgress, stepRole } from "./types"

/** Same cutoff as native iOS ContextualTourLaunch. */
export const CONTEXTUAL_TOUR_ACCOUNT_CREATED_AT_CUTOFF_ISO =
  "2026-09-23T00:00:00Z"

/**
 * Web walkthrough — step order, titles, and surfaces aligned with
 * `ContextualTourCatalog.walkthroughSteps` on iOS (21 informational steps).
 */
const walkthroughSteps: ContextualTourStep[] = [
  {
    target: "mainTabHome",
    title: "Home tab — Your Dashboard",
    message:
      "View your trading performance, journal, and analytics in one place.",
    surface: "dashboard",
  },
  {
    target: "dashboardGettingStarted",
    title: "Getting Started",
    message:
      "Complete these quick tasks to set up your trading journal, explore TradeTraxs, and get the most out of your experience.",
    surface: "dashboard",
    presentsIfUnmeasured: true,
  },
  {
    target: "dashboardAccountAndDates",
    title: "Accounts & Timeframe",
    message: "Choose which trading accounts and dates to analyze.",
    surface: "dashboard",
  },
  {
    target: "dashboardTrades",
    title: "Your Trade Journal",
    message: "Review and manage your recorded trades.",
    surface: "dashboard",
  },
  {
    target: "dashboardReports",
    title: "Performance Reports",
    message: "Review weekly and monthly trading performance.",
    surface: "dashboard",
  },
  {
    target: "dashboardWithdrawals",
    title: "Withdrawals & Expenses",
    message: "Track payouts, prop firm expenses, and business expenses.",
    surface: "dashboard",
  },
  {
    target: "dashboardCalendar",
    title: "Trading Calendar",
    message: "Review your trading performance day by day.",
    surface: "dashboard",
  },
  {
    target: "mainTabFeed",
    title: "Feed tab — Trading Community",
    message:
      "Connect with traders and discover shared trades, posts, and clips.",
    surface: "dashboard",
  },
  {
    target: "feedContentFilters",
    title: "Feed Filters",
    message: "Choose which types of content appear in your feed.",
    surface: "feed",
  },
  {
    target: "feedTradeRooms",
    title: "Trade Rooms",
    message: "Join trading communities, voice chats, and live streams.",
    surface: "feed",
  },
  {
    target: "feedExplore",
    title: "Explore",
    message: "Discover traders, content, and leaderboards.",
    surface: "feed",
  },
  {
    target: "mainTabCreate",
    title: "Create tab — Create & Journal",
    message:
      "Log trades, record withdrawals, and share posts, clips, and stories.",
    surface: "feed",
  },
  {
    target: "mainTabMessages",
    title: "Messages tab — Messages",
    message:
      "Access private messages, group conversations, and Trade Room chats.",
    surface: "feed",
  },
  {
    target: "mainTabProfile",
    title: "Profile tab — Your Profile",
    message: "Access your personal trading profile.",
    surface: "feed",
  },
  {
    target: "profileIdentity",
    title: "Profile header — Your Trading Identity",
    message:
      "Display your bio, trading statistics, and social information.",
    surface: "profile",
  },
  {
    target: "profileTradeRoom",
    title: "Your Trade Room",
    message: "Build your own trading community.",
    surface: "profile",
  },
  {
    target: "profileInsights",
    title: "Profile Insights",
    message:
      "Track your profile visits, content views, follower growth, and engagement to see how your trading community is growing.",
    surface: "profile",
    presentsIfUnmeasured: true,
  },
  {
    target: "profileSettings",
    title: "Settings button — Settings",
    message: "Manage your accounts, preferences, and TradeTraxs experience.",
    surface: "profile",
  },
  {
    target: "settingsAppearance",
    title: "Appearance",
    message: "Choose System, Light, or Dark mode.",
    surface: "settings",
  },
  {
    target: "settingsTradingRules",
    title: "Trading Rules",
    message: "Set trading limits and measure how consistently you follow them.",
    surface: "settings",
    presentsIfUnmeasured: true,
  },
  {
    title: "Trading Rules",
    message:
      "Would you like to configure your trading rules now? Replay this walkthrough anytime in Settings.",
    surface: "settings",
    role: "tradingRulesPrompt",
  },
]

export const CONTEXTUAL_TOUR_DASHBOARD: ContextualTourDefinition = {
  id: "dashboard",
  version: 1,
  steps: walkthroughSteps,
}

export function informationalStepCount(definition: ContextualTourDefinition): number {
  return definition.steps.filter((step) =>
    countsTowardProgress(stepRole(step))
  ).length
}