"use client"

import ExploreTraderCard from "@/app/components/explore/ExploreTraderCard"
import EmptyState from "@/app/components/ui/EmptyState"
import { countNoun } from "@/lib/countNoun"
import type { ExploreProfile, TraderTradeMeta } from "@/lib/exploreDiscover"
import { EXPLORE_V2_PANEL_CLASS } from "@/lib/exploreUi"

type Props = {
  displayedCount: number
  totalCount: number
  hasMoreProfiles: boolean
  visibleTraders: ExploreProfile[]
  tradeMetaByUserId: Record<string, TraderTradeMeta>
  currentUserId: string | null
  followingIds: Set<string>
  requestedIds: Set<string>
  followsYouIds: Set<string>
  onFollowingChange: (userId: string, following: boolean) => void
  onRequestedChange: (userId: string, requested: boolean) => void
  showLoadMore: boolean
  loadingMore: boolean
  onLoadMore: () => void
}

export default function ExploreSuggestedTradersSection({
  displayedCount,
  totalCount,
  hasMoreProfiles,
  visibleTraders,
  tradeMetaByUserId,
  currentUserId,
  followingIds,
  requestedIds,
  followsYouIds,
  onFollowingChange,
  onRequestedChange,
  showLoadMore,
  loadingMore,
  onLoadMore,
}: Props) {
  if (totalCount === 0) {
    return (
      <EmptyState
        title="No traders match these filters"
        description="Try a broader category or clear your filters."
        className="py-12"
      />
    )
  }

  return (
    <section
      className={EXPLORE_V2_PANEL_CLASS}
      id="explore-panel-traders"
      role="tabpanel"
      aria-labelledby="explore-suggested-traders-heading"
    >
      <div className="tt-explore-v2-section-head">
        <h2 id="explore-suggested-traders-heading" className="tt-explore-v2-section-title">
          Suggested Traders
        </h2>
        <p className="tt-explore-v2-section-sub">
          Public profiles to follow · matched to your filters
        </p>
      </div>
      <p className="mb-3 text-xs text-[color:var(--tt-text-muted)]">
        Showing {displayedCount.toLocaleString()} of {countNoun(totalCount, "trader")}
        {hasMoreProfiles ? "+" : ""}
      </p>
      <div className="tt-explore-v2-trader-grid">
        {visibleTraders.map((profile, index) => (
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
            eagerAvatar={index < 12}
          />
        ))}
      </div>
      {showLoadMore ? (
        <div className="mt-5 flex justify-center">
          <button
            type="button"
            onClick={onLoadMore}
            disabled={loadingMore}
            className="tt-explore-v2-primary-btn disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loadingMore ? "Loading…" : "Load More"}
          </button>
        </div>
      ) : null}
    </section>
  )
}