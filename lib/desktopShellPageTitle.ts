import { pathMatchesPrefix } from "@/lib/pathPrefixMatch"

const TITLES: { prefix: string; title: string }[] = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/create/post", title: "Create Post" },
  { prefix: "/create/clip", title: "Create Clip" },
  { prefix: "/create/achievement", title: "Create Achievement" },
  { prefix: "/create/withdrawal", title: "Record Withdrawal" },
  { prefix: "/create/story", title: "Create Story" },
  { prefix: "/app", title: "Add Trade" },
  { prefix: "/review", title: "Review Trades" },
  { prefix: "/import", title: "Import Trades" },
  { prefix: "/trades", title: "Trades" },
  { prefix: "/trade/", title: "Trade" },
  { prefix: "/calendar", title: "Calendar" },
  { prefix: "/feed", title: "Feed" },
  { prefix: "/messages", title: "Messages" },
  { prefix: "/community", title: "Trade Rooms" },
  { prefix: "/settings", title: "Settings" },
  { prefix: "/profile", title: "Profile" },
  { prefix: "/explore", title: "Explore" },
  { prefix: "/leaderboard", title: "Leaderboard" },
  { prefix: "/notifications", title: "Activity" },
  { prefix: "/scorecard", title: "Scorecard & Rules" },
  { prefix: "/analytics/propfirm", title: "Prop Firm Analytics" },
  { prefix: "/withdrawals/", title: "Withdrawal" },
  { prefix: "/withdrawals", title: "Withdrawals" },
  { prefix: "/prop-firm-expenses", title: "Expense Tracker" },
  { prefix: "/psychology/analytics", title: "Psychology Analytics" },
  { prefix: "/psychology/coach", title: "Psychology Coach" },
  { prefix: "/check-in-history/", title: "Check-In" },
  { prefix: "/check-in-history", title: "Check-In History" },
  { prefix: "/analyst", title: "AI Analyst" },
  { prefix: "/backtest", title: "Backtesting" },
  { prefix: "/achievements", title: "Achievements" },
  { prefix: "/streaks", title: "Streaks" },
  { prefix: "/vault", title: "Vault" },
  { prefix: "/affiliate/dashboard", title: "Affiliate Dashboard" },
  { prefix: "/payouts", title: "Payouts" },
  { prefix: "/admin", title: "Admin" },
  { prefix: "/help", title: "Help Center" },
  { prefix: "/support", title: "Contact Support" },
  { prefix: "/feedback", title: "Feedback" },
  { prefix: "/report-bug", title: "Report a Bug" },
  { prefix: "/leave-review", title: "Leave a Review" },
  { prefix: "/whats-new", title: "What's New" },
  { prefix: "/feature-requests", title: "Feature Requests" },
]

export function resolveDesktopShellPageTitle(pathname: string): string | null {
  const path = pathname.split("?")[0] ?? pathname
  for (const row of TITLES) {
    if (pathMatchesPrefix(path, row.prefix)) {
      return row.title
    }
  }
  return null
}