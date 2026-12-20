"use client"

import ExploreTraderCard from "@/app/components/explore/ExploreTraderCard"
import type { ExploreProfile, TraderTradeMeta } from "@/lib/exploreDiscover"
import { EXPLORE_V2_PANEL_CLASS } from "@/lib/exploreUi"
import ExploreDiscoverSectionHead from "@/app/components/explore/ExploreDiscoverSectionHead"

export const EXPLORE_DISCOVER_TRADERS_PREVIEW_LIMIT = 6

type Props = {
  traders: ExploreProfile[]
  tradeMetaByUserId: Record<string, TraderTradeMeta>
  currentUserId: string | null
  followingIds: Set<string>
  requestedIds: Set<string>
  followsYouIds: Set<string>
  onFollowingChange: (userId: string, following: boolean) => void
  onRequestedChange: (userId: string, requested: boolean) => void
  onViewAll: () => void
}

export default function ExploreDiscoverTradersPreview({
  traders,
  tradeMetaByUserId,
  currentUserId,
  followingIds,
  requestedIds,
  followsYouIds,
  onFollowingChange,
  onRequestedChange,
  onViewAll,
}: Props) {
  const preview = traders.slice(0, EXPLORE_DISCOVER_TRADERS_PREVIEW_LIMIT)
  if (preview.length === 0) return null

  return (
    <section
      className={EXPLORE_V2_PANEL_CLASS}
      aria-labelledby="explore-discover-traders-heading"
    >
      <ExploreDiscoverSectionHead
        titleId="explore-discover-traders-heading"
        title="Suggested Traders"
        subtitle="Profiles you might want to follow"
        onViewAll={onViewAll}
      />
      <div className="tt-explore-v2-trader-grid">
        {preview.map((profile, index) => (
          <ExploreTraderCard
            key={profile.id}
            profile={profile}
            tradeMeta={tradeMetaByUserId[profile.id]}
            currentUserId={currentUserId}
            followingIds={followingIds}
            requestedIds={requestedIds}
            followsYouIds={followsYouIds}
            onFollowingChange={onFollowingChange}
            onRequestedChange={onRequestedChange}
            eagerAvatar={index < 6}
          />
        ))}
      </div>
    </section>
  )
}