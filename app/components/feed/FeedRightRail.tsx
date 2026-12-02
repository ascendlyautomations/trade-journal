"use client"

import FeedLiveNow from "@/app/components/feed/FeedLiveNow"
import FeedPopularRooms from "@/app/components/feed/FeedPopularRooms"
import FeedSuggestedTraders from "@/app/components/feed/FeedSuggestedTraders"

type FeedRightRailProps = {
  viewerId: string
  followingIds: readonly string[]
  onFollowingChange: (targetUserId: string, following: boolean) => void
  /** When false, discovery modules do not fetch (content-width gate). */
  discoveryActive?: boolean
}

export default function FeedRightRail({
  viewerId,
  followingIds,
  onFollowingChange,
  discoveryActive = false,
}: FeedRightRailProps) {
  if (!discoveryActive) return null

  return (
    <>
      <FeedLiveNow discoveryActive={discoveryActive} />
      <FeedSuggestedTraders
        viewerId={viewerId}
        followingIds={followingIds}
        onFollowingChange={onFollowingChange}
        discoveryActive={discoveryActive}
      />
      <FeedPopularRooms discoveryActive={discoveryActive} />
    </>
  )
}
