import type { ContextualTourDefinition, ContextualTourStep } from "./types"
import { countsTowardProgress, stepRole } from "./types"

/** Same cutoff as native iOS ContextualTourLaunch. */
export const CONTEXTUAL_TOUR_ACCOUNT_CREATED_AT_CUTOFF_ISO =
  "2026-09-23T00:00:00Z"

/**
 * Web-first product walkthrough (~15 steps + optional trading-rules prompt).
 * Desktop: sidebar + dashboard shells. Mobile: tab bar + hamburger (via mobileTarget).
 */
const walkthroughSteps: ContextualTourStep[] = [
  {
    title: "Welcome to TradeTraxs",
    message:
      "This short tour shows where to journal trades, measure discipline, and grow with the community. You can replay it anytime from Help or Settings.",
    surface: "dashboard",
    role: "narration",
  },
  {
    target: "dashboardPerformance",
    title: "Your Dashboard",
    message:
      "Your performance overview lives here—P&L, win rate, and the metrics that matter for your current accounts and timeframe.",
    surface: "dashboard",
  },
  {
    target: "dashboardAccountAndDates",
    title: "Filter Your Performance",
    message:
      "Switch trading accounts and date ranges to see exactly what you traded during each period.",
    surface: "dashboard",
  },
  {
    target: "dashboardGettingStarted",
    title: "Getting Started",
    message:
      "Use this checklist to log your first trade, connect tools, and finish the essentials without guesswork.",
    surface: "dashboard",
    presentsIfUnmeasured: true,
  },
  {
    target: "desktopNavTrades",
    mobileTarget: "dashboardTrades",
    title: "Your Trading Journal",
    message:
      "Trades and Calendar live under Journal—review entries, drill into days, and keep your history organized.",
    surface: "dashboard",
  },
  {
    target: "desktopNavScorecard",
    mobileTarget: "desktopNavScorecard",
    title: "Trading Discipline",
    message:
      "Scorecard and Trading Rules turn your limits into measurable compliance—see how consistently you follow your plan.",
    surface: "dashboard",
  },
  {
    target: "desktopNavPsychologyAnalytics",
    mobileTarget: "desktopNavPsychologyAnalytics",
    title: "Trading Psychology",
    message:
      "Psychology Analytics connects check-ins with your journal. Items with a PRO badge are TraxPro—Free users can still open sample previews to explore before upgrading.",
    surface: "dashboard",
  },
  {
    target: "desktopNavPropFirm",
    mobileTarget: "desktopNavPropFirm",
    title: "Prop Firm Management",
    message:
      "Prop Firm analytics, Trading Payouts, and the Expense Tracker help you track evals, funded payouts, and true prop profitability.",
    surface: "dashboard",
  },
  {
    target: "desktopNavAnalyst",
    mobileTarget: "desktopNavAnalyst",
    title: "AI-Powered Trading",
    message:
      "AI Analyst reviews individual trades; Psychology Coach turns journal facts into coaching. PRO tools include sample previews where available—upgrades never interrupt this tour.",
    surface: "dashboard",
  },
  {
    target: "desktopNavBacktest",
    mobileTarget: "desktopNavBacktest",
    title: "Backtesting",
    message:
      "Backtest Lab replays sessions and compares strategies with disciplined, isolated simulations.",
    surface: "dashboard",
  },
  {
    target: "desktopNavFeed",
    mobileTarget: "mainTabFeed",
    title: "Trading Community",
    message:
      "Feed, Trade Rooms, and Explore are your social hub—follow traders, join rooms, and discover content.",
    surface: "dashboard",
  },
  {
    target: "desktopNavCreate",
    mobileTarget: "mainTabCreate",
    title: "Create Anything",
    message:
      "Log trades, withdrawals, posts, clips, and stories from one create menu—available from the sidebar on desktop or the + tab on mobile.",
    surface: "dashboard",
  },
  {
    target: "desktopNavMessages",
    mobileTarget: "mainTabMessages",
    title: "Messages & Profile",
    message:
      "Direct messages and Trade Room chats stay in Messages. Your public profile and settings are always one click away in the sidebar footer or profile tab.",
    surface: "dashboard",
  },
  {
    target: "settingsAppearance",
    title: "Make It Yours",
    message:
      "In Settings, pick Appearance: TradeTraxs OG, Dark, Light, or a Custom palette that matches how you like to work.",
    surface: "settings",
  },
  {
    title: "You're ready to trade smarter",
    message:
      "Explore the journal, finish Getting Started tasks, and customize Trading Rules when you're ready. Replay this tour anytime from Help.",
    surface: "dashboard",
    role: "finish",
  },
  {
    title: "Trading Rules",
    message:
      "Would you like to configure your trading rules now? Replay this walkthrough anytime in Settings or Help.",
    surface: "settings",
    role: "tradingRulesPrompt",
  },
]

export const CONTEXTUAL_TOUR_DASHBOARD: ContextualTourDefinition = {
  id: "dashboard",
  version: 2,
  steps: walkthroughSteps,
}

export function informationalStepCount(definition: ContextualTourDefinition): number {
  return definition.steps.filter((step) =>
    countsTowardProgress(stepRole(step))
  ).length
}