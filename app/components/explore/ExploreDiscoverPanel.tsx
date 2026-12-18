"use client"

import ExploreDiscoverPostsSection from "@/app/components/explore/ExploreDiscoverPostsSection"
import ExploreDiscoverRoomsPreview from "@/app/components/explore/ExploreDiscoverRoomsPreview"
import ExploreDiscoverTradersPreview from "@/app/components/explore/ExploreDiscoverTradersPreview"
import ExploreLiveTradersNowSection from "@/app/components/explore/ExploreLiveTradersNowSection"
import ExploreTopPerformersSection from "@/app/components/explore/ExploreTopPerformersSection"
import type { ExploreProfile, TraderTradeMeta } from "@/lib/exploreDiscover"
import type { ExploreLiveTraderNow } from "@/lib/exploreLiveTradersNowClient"
import type { ExploreWeeklyTopPerformer } from "@/lib/exploreWeeklyTopPerformers"
import type { PopularTradeRoom } from "@/lib/popularTradeRooms"

type Props = {
  weeklyTopPerformers: ExploreWeeklyTopPerformer[]
  weeklyTopTitle: string
  weeklyTopSubtitle: string
  weeklyTopHasPeriod: boolean
  weeklyTopLoading: boolean
  weeklyTopError: string | null
  onRetryWeeklyTop: () => void
  liveTraders: ExploreLiveTraderNow[]
  liveTradersLoading: boolean
  liveTradersError: string | null
  onRetryLiveTraders: () => void
  currentUserId: string | null
  suggestedTraders: ExploreProfile[]
  tradeMetaByUserId: Record<string, TraderTradeMeta>
  followingIds: Set<string>
  requestedIds: Set<string>
  followsYouIds: Set<string>
  onFollowingChange: (userId: string, following: boolean) => void
  onRequestedChange: (userId: string, requested: boolean) => void
  seedRooms: PopularTradeRoom[] | null | undefined
  memberRoomIds: Set<string>
  onViewAllTraders: () => void
  onViewAllRooms: () => void
}

export default function ExploreDiscoverPanel({
  weeklyTopPerformers,
  weeklyTopTitle,
  weeklyTopSubtitle,
  weeklyTopHasPeriod,
  weeklyTopLoading,
  weeklyTopError,
  onRetryWeeklyTop,
  liveTraders,
  liveTradersLoading,
  liveTradersError,
  onRetryLiveTraders,
  currentUserId,
  suggestedTraders,
  tradeMetaByUserId,
  followingIds,
  requestedIds,
  followsYouIds,
  onFollowingChange,
  onRequestedChange,
  seedRooms,
  memberRoomIds,
  onViewAllTraders,
  onViewAllRooms,
}: Props) {
  return (
    <div className="tt-explore-v2-stack">
      <ExploreTopPerformersSection
        performers={weeklyTopPerformers}
        periodTitle={weeklyTopTitle}
        periodSubtitle={weeklyTopSubtitle}
        hasLeaderboardPeriod={weeklyTopHasPeriod}
        loading={weeklyTopLoading}
        error={weeklyTopError}
        onRetry={onRetryWeeklyTop}
      />
      <ExploreLiveTradersNowSection
        items={liveTraders}
        loading={liveTradersLoading}
        error={liveTradersError}
        onRetry={onRetryLiveTraders}
      />
      <ExploreDiscoverPostsSection currentUserId={currentUserId} />
      <ExploreDiscoverTradersPreview
        traders={suggestedTraders}
        tradeMetaByUserId={tradeMetaByUserId}
        currentUserId={currentUserId}
        followingIds={followingIds}
        requestedIds={requestedIds}
        followsYouIds={followsYouIds}
        onFollowingChange={onFollowingChange}
        onRequestedChange={onRequestedChange}
        onViewAll={onViewAllTraders}
      />
      <ExploreDiscoverRoomsPreview
        rooms={seedRooms}
        memberRoomIds={memberRoomIds}
        onViewAll={onViewAllRooms}
      />
    </div>
  )
}