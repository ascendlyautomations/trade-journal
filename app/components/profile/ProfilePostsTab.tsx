"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { PROFILE_V2_TAB_EMPTY_STATE_CLASS } from "@/lib/profileV2TabEmptyState"
import { SOCIAL_EMPTY_STATE_CTA_CLASS } from "@/lib/socialEmptyStateCta"
import ProfilePrivateTabMessage from "./ProfilePrivateTabMessage"
import type { ProfileWallPostRow } from "./profileTypes"

type ProfilePostsTabProps = {
  posts: ProfileWallPostRow[]
  ready: boolean
  isOwnProfile: boolean
  canView: boolean
  hasMore?: boolean
  loadingMore?: boolean
  onLoadMore?: () => void
  onCreateStory: () => void
  onCreatePost: () => void
  onCreateReel: () => void
  onCreateQuickTrade: () => void
  renderPost: (post: ProfileWallPostRow) => ReactNode
}

function getAppScrollRoot(): Element | null {
  if (typeof document === "undefined") return null
  const el = document.querySelector("[data-tt-app-scroll]")
  return el instanceof HTMLElement ? el : null
}

export default function ProfilePostsTab({
  posts,
  ready,
  isOwnProfile,
  canView,
  hasMore = false,
  loadingMore = false,
  onLoadMore,
  onCreateStory,
  onCreatePost,
  onCreateReel,
  onCreateQuickTrade,
  renderPost,
}: ProfilePostsTabProps) {
  const [isMobile, setIsMobile] = useState(false)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(loadingMore)
  const hasMoreRef = useRef(hasMore)
  loadingRef.current = loadingMore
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
        if (loadingRef.current || !hasMoreRef.current) return
        onLoadMore()
      },
      { root: getAppScrollRoot(), rootMargin: "0px", threshold: 0 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [canView, hasMore, isMobile, onLoadMore, posts.length])

  return (
    <div className="tt-profile-v2-tab-body">
      {!ready ? (
        <div className="tt-profile-v2-posts-gallery">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="tt-profile-v2-grid-skeleton h-48 w-full rounded-[var(--tt-radius-lg)]" />
          ))}
        </div>
      ) : posts.length === 0 ? (
        isOwnProfile ? (
          <EmptyState
            title="No Posts Yet"
            description="Share trades and updates with the community."
            action={
              <button
                type="button"
                onClick={onCreatePost}
                className={SOCIAL_EMPTY_STATE_CTA_CLASS}
              >
                Create Post
              </button>
            }
            className={PROFILE_V2_TAB_EMPTY_STATE_CLASS}
          />
        ) : !canView ? (
          <ProfilePrivateTabMessage />
        ) : (
          <p className="tt-profile-v2-tab-empty">No posts yet.</p>
        )
      ) : (
        <div className="tt-profile-v2-posts-gallery">
          {posts.map((post) => (
            <div key={post.id} id={`post-${post.id}`}>
              {renderPost(post)}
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
          disabled={loadingMore}
          className="tt-profile-v2-load-more"
        >
          Load More
        </button>
      ) : null}
    </div>
  )
}
