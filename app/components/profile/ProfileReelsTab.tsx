"use client"

import EmptyState from "@/app/components/ui/EmptyState"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import ProfileReelCard from "./ProfileReelCard"
import type { ReelRow } from "@/lib/reels"
import { memo } from "react"

type ProfileReelsTabProps = {
  ready: boolean
  reels: ReelRow[]
  isOwnProfile: boolean
  canView: boolean
  onCreateReel: () => void
  onOpenReel: (reel: ReelRow) => void
}

function ProfileReelsTab({
  ready,
  reels,
  isOwnProfile,
  canView,
  onCreateReel,
  onOpenReel,
}: ProfileReelsTabProps) {
  return (
    <div className="mt-1 w-full pb-8 sm:mt-4">
      {!ready ? (
        <div className="tt-profile-v2-clips-gallery">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="tt-profile-v2-grid-skeleton aspect-[9/16] w-full rounded-md"
            />
          ))}
        </div>
      ) : reels.length === 0 ? (
        isOwnProfile ? (
          <EmptyState
            title="No Clips Yet"
            description="Share short vertical videos with your followers."
            action={
              <button
                type="button"
                onClick={onCreateReel}
                className="text-sm font-medium text-blue-300 hover:text-blue-200"
              >
                Create Clip →
              </button>
            }
            className="py-10"
          />
        ) : !canView ? (
          <ProfilePrivateTabMessage />
        ) : (
          <p className="tt-profile-v2-tab-empty">No clips yet.</p>
        )
      ) : (
        <div className="tt-profile-v2-clips-gallery">
          {reels.map((reel) => (
            <ProfileReelCard
              key={reel.id}
              reel={reel}
              galleryV2
              onOpen={() => onOpenReel(reel)}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export default memo(ProfileReelsTab)
