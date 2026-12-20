import type { LeaderboardAccountTypeFilter } from "@/lib/leaderboardChart"
import {
  LEADERBOARD_AUDIENCE_OPTIONS,
  LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS,
  LEADERBOARD_CATEGORY_OPTIONS,
  leaderboardTimeframeSelectValue,
  parseLeaderboardTimeframeSelectValue,
  type LeaderboardBootstrapAudience,
  type LeaderboardBootstrapCategory,
  type LeaderboardPageTimeframe,
} from "@/lib/leaderboardBootstrap"

export const LEADERBOARD_ACCOUNT_FILTER_OPTIONS: {
  label: string
  value: LeaderboardAccountTypeFilter
}[] = [
  { label: "All Accounts", value: "all" },
  { label: "Live", value: "live" },
  { label: "Funded", value: "funded" },
  { label: "Eval", value: "eval" },
]

export const LEADERBOARD_TIMEFRAME_SELECT_OPTIONS = LEADERBOARD_BOOTSTRAP_TIMEFRAME_OPTIONS.map(
  (option) => ({
    label: option.label,
    value: leaderboardTimeframeSelectValue(option.timeframe),
  })
)

export const LEADERBOARD_METRIC_SELECT_OPTIONS = LEADERBOARD_CATEGORY_OPTIONS.map(
  (option) => ({
    label: option.label,
    value: option.value,
  })
)

/** Display "Everyone" for the all-audience value. */
export const LEADERBOARD_AUDIENCE_SELECT_OPTIONS = LEADERBOARD_AUDIENCE_OPTIONS.map(
  (option) => ({
    label: option.value === "all" ? "Everyone" : option.label,
    value: option.value,
  })
)

export function onLeaderboardTimeframeSelect(raw: string): LeaderboardPageTimeframe {
  return parseLeaderboardTimeframeSelectValue(raw)
}

export function leaderboardAudienceFromSelect(
  raw: string
): LeaderboardBootstrapAudience {
  if (raw === "friends" || raw === "following") return raw
  return "all"
}

export function leaderboardCategoryFromSelect(
  raw: string
): LeaderboardBootstrapCategory {
  const match = LEADERBOARD_CATEGORY_OPTIONS.find((o) => o.value === raw)
  return match?.value ?? "pnl"
}