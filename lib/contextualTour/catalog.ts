import type { ContextualTourDefinition, ContextualTourStep } from "./types"
import { countsTowardProgress, stepRole } from "./types"

/** Same cutoff as native iOS ContextualTourLaunch. */
export const CONTEXTUAL_TOUR_ACCOUNT_CREATED_AT_CUTOFF_ISO =
  "2026-09-23T00:00:00Z"

/**
 * Web product walkthrough (17 steps). Desktop sidebar + mobile tab/hamburger targets.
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
    target: "dashboardGettingStarted",
    title: "Getting Started",
    message:
      "Use this checklist to log your first trade, connect tools, and finish the essentials without guesswork.",
    surface: "dashboard",
    presentsIfUnmeasured: true,
  },
  {
    target: "desktopNavDashboard",
    title: "Your Dashboard",
    message:
      "Your Dashboard is the home base for performance—open it anytime from the sidebar to see P&L, win rate, and the metrics that matter.",
    surface: "dashboard",
  },
  {
    target: "desktopNavTrades",
    mobileTarget: "desktopNavTrades",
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
    target: "desktopNavFeed",
    mobileTarget: "mainTabFeed",
    title: "Feed",
    message:
      "The Feed is your social timeline—follow traders, celebrate milestones, and stay close to the community.",
    surface: "dashboard",
  },
  {
    target: "desktopNavProfile",
    mobileTarget: "mainTabProfile",
    title: "Your Profile",
    message:
      "Your public profile showcases your journal identity, stats, and trade room—keep it polished for the community.",
    surface: "dashboard",
  },
  {
    target: "desktopNavMessages",
    mobileTarget: "mainTabMessages",
    title: "Messages",
    message: "Direct messages and Trade Room chats live here.",
    surface: "dashboard",
  },
  {
    target: "desktopNavTradeRooms",
    mobileTarget: "desktopNavTradeRooms",
    title: "Trade Rooms",
    message:
      "Trade Rooms are live spaces to watch, discuss, and learn together with other traders.",
    surface: "dashboard",
  },
  {
    target: "desktopNavExpenseTracker",
    mobileTarget: "desktopNavExpenseTracker",
    title: "Expense Tracker",
    message:
      "Track eval fees, payouts, and true prop profitability in one place—PRO badge marks TraxPro tools with sample previews where available.",
    surface: "dashboard",
  },
  {
    target: "desktopNavPsychologyCoach",
    mobileTarget: "desktopNavPsychologyCoach",
    title: "Psychology Coach",
    message:
      "Psychology Coach turns journal facts into AI coaching. PRO tools never interrupt this tour—explore sample previews first if you are on Free.",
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
    target: "desktopNavSettings",
    mobileTarget: "desktopNavSettings",
    title: "Settings",
    message:
      "Settings is where you manage accounts, notifications, billing, and how TradeTraxs works for you.",
    surface: "dashboard",
  },
  {
    target: "settingsAppearance",
    title: "Appearance",
    message:
      "Pick Appearance: TradeTraxs OG, Dark, Light, or a Custom palette that matches how you like to work.",
    surface: "settings",
  },
  {
    title: "Trading Rules",
    message:
      "Would you like to configure your trading rules now? Replay this walkthrough anytime in Settings or Help.",
    surface: "dashboard",
    role: "tradingRulesPrompt",
  },
  {
    title: "You're All Set",
    message:
      "Explore the journal, finish any remaining Getting Started tasks, and customize Trading Rules when you are ready. Replay this tour anytime from Help.",
    surface: "dashboard",
    role: "finish",
  },
]

export const CONTEXTUAL_TOUR_DASHBOARD: ContextualTourDefinition = {
  id: "dashboard",
  version: 3,
  steps: walkthroughSteps,
}

export function informationalStepCount(definition: ContextualTourDefinition): number {
  return definition.steps.filter((step) =>
    countsTowardProgress(stepRole(step))
  ).length
}