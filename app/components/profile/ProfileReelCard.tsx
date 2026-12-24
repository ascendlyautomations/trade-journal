"use client"

import ReelClipPlayOverlay from "@/app/components/ReelClipPlayOverlay"
import ReelIdlePoster from "@/app/components/ReelIdlePoster"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import type { FeedLikeMeta } from "@/app/components/feed/FeedPostCard"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"
import type { ReelRow } from "@/lib/reels"
import { resolveReelCaption } from "@/lib/reels"
import { formatRelativeTime } from "@/lib/formatRelativeTime"

type ProfileReelCardProps = {
  reel: ReelRow
  post: any
  user: { id: string } | null
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  comments: any[]
  onOpen: () => void
  onOpenComments: () => void
  onToggleLike: () => void
  onSharePost?: () => void
  galleryV2?: boolean
}

export default function ProfileReelCard({
  reel,
  post,
  user,
  likeMeta,
  likeBusy = false,
  comments,
  onOpen,
  onOpenComments,
  onToggleLike,
  onSharePost,
  galleryV2 = false,
}: ProfileReelCardProps) {
  const caption = resolveReelCaption(reel)

  if (!galleryV2) {
    return (
      <button
        type="button"
        onClick={onOpen}
        className="group w-full overflow-hidden rounded-xl border border-white/10 bg-white/5 text-left transition hover:border-emerald-400/30 hover:bg-white/[0.07]"
      >
        <div className="relative aspect-[9/16] w-full overflow-hidden bg-black/40">
          <ReelIdlePoster
            thumbnailUrl={reel.thumbnail_url}
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
          />
        </div>
        <div className="tt-profile-reel-meta space-y-1.5 p-3">
          <p className="line-clamp-2 text-sm text-gray-100">{caption || "No caption"}</p>
          <p className="text-[11px] text-gray-400">
            {formatRelativeTime(reel.created_at)}
          </p>
        </div>
      </button>
    )
  }

  return (
    <article
      role="button"
      tabIndex={0}
      className="tt-profile-v2-reel-tile group flex h-full min-h-0 w-full cursor-pointer flex-col"
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpen()
        }
      }}
    >
      <div className="tt-profile-v2-reel-thumb shrink-0">
        <ReelIdlePoster
          thumbnailUrl={reel.thumbnail_url}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.02]"
        />
        <div className="opacity-0 transition group-hover:opacity-100">
          <ReelClipPlayOverlay
            buttonClassName="h-11 w-11"
            dimClassName="bg-transparent"
          />
        </div>
        {reel.duration_seconds != null ? (
          <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-medium tabular-nums text-white">
            {formatReelDuration(reel.duration_seconds)}
          </span>
        ) : null}
      </div>

      <div className="tt-profile-v2-reel-footer">
        {caption ? (
          <p className="tt-profile-v2-reel-caption line-clamp-2">{caption}</p>
        ) : (
          <p className="tt-profile-v2-reel-caption italic opacity-70">No caption</p>
        )}
        <p className="tt-profile-v2-reel-meta-time">
          {formatRelativeTime(reel.created_at)}
        </p>
      </div>

      <div
        className="tt-profile-v2-reel-engagement mt-auto shrink-0"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <PostInteractionsEngagement
          post={post}
          user={user}
          comments={comments}
          commentCount={comments.length}
          likeMeta={likeMeta}
          likeBusy={likeBusy}
          onToggleLike={() => onToggleLike()}
          onOpenComments={() => onOpenComments()}
          onSharePost={onSharePost ? () => onSharePost() : undefined}
          vaultContentRef={vaultRefFromFeedItem(post)}
          stopPropagation
          surface="profile-v2"
        />
      </div>
    </article>
  )
}

function formatReelDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  return `${mins}:${String(secs).padStart(2, "0")}`
}