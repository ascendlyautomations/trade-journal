"use client"

import EmptyState from "@/app/components/ui/EmptyState"
import { PROFILE_V2_TAB_EMPTY_STATE_CLASS } from "@/lib/profileV2TabEmptyState"
import { SOCIAL_EMPTY_STATE_CTA_CLASS } from "@/lib/socialEmptyStateCta"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import ProfileReelCard from "./ProfileReelCard"
import type { ReelRow } from "@/lib/reels"
import { memo, useEffect, useRef, useState, type ReactNode } from "react"

type ProfileReelsTabProps = {
  ready: boolean
  reels: ReelRow[]
  isOwnProfile: boolean
  canView: boolean
  onCreateReel: () => void
  onOpenReel: (reel: ReelRow) => void
  renderReel?: (reel: ReelRow) => ReactNode
  hasMore?: boolean
  onLoadMore?: () => void
}

function getAppScrollRoot(): Element | null {
  if (typeof document === "undefined") return null
  const el = document.querySelector("[data-tt-app-scroll]")
  return el instanceof HTMLElement ? el : null
}

function ProfileReelsTab({
  ready,
  reels,
  isOwnProfile,
  canView,
  onCreateReel,
  onOpenReel,
  renderReel,
  hasMore = false,
  onLoadMore,
}: ProfileReelsTabProps) {
  const [isMobile, setIsMobile] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const hasMoreRef = useRef(hasMore)
  hasMoreRef.current = hasMore

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)")
    const sync = () => setIsMobile(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    if (!isMobile || !canView || !hasMore || !onLoadMore) return
    const sentinel = sentinelRef.current
    if (!sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        if (!hasMoreRef.current) return
        onLoadMore()
      },
      { root: getAppScrollRoot(), rootMargin: "0px", threshold: 0 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [canView, hasMore, isMobile, onLoadMore, reels.length])

  return (
    <div className="tt-profile-v2-tab-body">
      {!ready ? (
        <div className="tt-profile-v2-clips-gallery">
          {Array.from({ length: 6 }).map((_, i) => (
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
                className={SOCIAL_EMPTY_STATE_CTA_CLASS}
              >
                Create Clip
              </button>
            }
            className={PROFILE_V2_TAB_EMPTY_STATE_CLASS}
          />
        ) : !canView ? (
          <ProfilePrivateTabMessage />
        ) : (
          <p className="tt-profile-v2-tab-empty">No clips yet.</p>
        )
      ) : (
        <div className="tt-profile-v2-clips-gallery">
          {reels.map((reel) => (
            <div key={reel.id} id={`reel-${reel.id}`} className="min-h-0">
              {renderReel ? (
                renderReel(reel)
              ) : (
                <ProfileReelCard
                  reel={reel}
                  post={{ id: reel.id }}
                  user={null}
                  likeMeta={{ count: 0, liked: false }}
                  comments={[]}
                  galleryV2
                  onOpen={() => onOpenReel(reel)}
                  onOpenComments={() => onOpenReel(reel)}
                  onToggleLike={() => {}}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {isMobile && hasMore && canView ? (
        <div ref={sentinelRef} className="h-1 w-full shrink-0" aria-hidden />
      ) : null}

      {!isMobile && hasMore && canView && onLoadMore ? (
        <button
          type="button"
          onClick={onLoadMore}
          className="tt-profile-v2-load-more"
        >
          Load More
        </button>
      ) : null}
    </div>
  )
}

export default memo(ProfileReelsTab)
