import type { ContextualTourDefinition, ContextualTourStep } from "./types"
import { countsTowardProgress, stepRole } from "./types"

/** Same cutoff as native iOS ContextualTourLaunch. */
export const CONTEXTUAL_TOUR_ACCOUNT_CREATED_AT_CUTOFF_ISO =
  "2026-09-23T00:00:00Z"

/** First-run web walkthrough — focused core surfaces (no expense-tracker detour). */
const walkthroughSteps: ContextualTourStep[] = [
  {
    target: "dashboardAccountAndDates",
    title: "Accounts & timeframe",
    message:
      "Choose which accounts and date range power your dashboard analytics.",
    surface: "dashboard",
  },
  {
    target: "dashboardPerformance",
    title: "Dashboard analytics",
    message:
      "Track net P&L, equity, and performance trends for the period you selected.",
    surface: "dashboard",
  },
  {
    target: "dashboardTrades",
    title: "Trading journal",
    message:
      "Open Trades to review entries. Use Add Trade or Import CSV on the dashboard to build your journal.",
    surface: "dashboard",
  },
  {
    target: "dashboardCalendar",
    title: "Calendar",
    message: "See daily P&L and drill into specific trading days.",
    surface: "dashboard",
  },
  {
    target: "dashboardGettingStarted",
    title: "Getting Started checklist",
    message:
      "Open Onboarding in the top nav anytime for guided tasks — log trades, follow traders, join rooms, and more.",
    surface: "dashboard",
  },
  {
    target: "feedContentFilters",
    title: "Social feed",
    message: "Filter the feed by trades, posts, clips, and community activity.",
    surface: "feed",
  },
  {
    target: "feedTradeRooms",
    title: "Trade rooms",
    message: "Join live communities to discuss markets, ideas, and setups.",
    surface: "feed",
  },
  {
    target: "settingsBroker",
    title: "Settings & integrations",
    message:
      "Manage your profile, broker connections, appearance, and account preferences here.",
    surface: "settings",
  },
  {
    title: "You're all set",
    message:
      "Explore at your own pace. Replay this walkthrough anytime from Settings or Help.",
    surface: "settings",
    role: "finish",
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