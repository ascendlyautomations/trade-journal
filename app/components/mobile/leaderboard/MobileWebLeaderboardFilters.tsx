"use client"

import LeaderboardV2Toolbar from "@/app/components/leaderboard/LeaderboardV2Toolbar"
import type { LeaderboardAccountTypeFilter } from "@/lib/leaderboardChart"
import type {
  LeaderboardBootstrapAudience,
  LeaderboardBootstrapCategory,
  LeaderboardPageTimeframe,
} from "@/lib/leaderboardBootstrap"

type MobileWebLeaderboardFiltersProps = {
  audience: LeaderboardBootstrapAudience
  onAudienceChange: (value: LeaderboardBootstrapAudience) => void
  pageTimeframe: LeaderboardPageTimeframe
  onPageTimeframeChange: (value: LeaderboardPageTimeframe) => void
  category: LeaderboardBootstrapCategory
  onCategoryChange: (value: LeaderboardBootstrapCategory) => void
  accountTypeFilter: LeaderboardAccountTypeFilter
  onAccountTypeFilterChange: (value: LeaderboardAccountTypeFilter) => void
  usesRpcRankings: boolean
  customRangeStart: string
  customRangeEnd: string
  onCustomRangeStartChange: (value: string) => void
  onCustomRangeEndChange: (value: string) => void
}

/** Mobile uses the same compact filter bar (2×2 grid) as desktop. */
export default function MobileWebLeaderboardFilters(
  props: MobileWebLeaderboardFiltersProps
) {
  return <LeaderboardV2Toolbar {...props} />
}