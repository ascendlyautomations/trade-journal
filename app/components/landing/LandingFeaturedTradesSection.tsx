"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react"
import FeedPostCard, {
  EMPTY_COMMENTS,
  EMPTY_LIKE_META,
  type FeedLikeMeta,
} from "@/app/components/feed/FeedPostCard"
import { queryFeedComments } from "@/app/components/feed/feedPostHelpers"
import type { FeedItem } from "@/app/components/feed/feedPostHelpers"
import type { FeaturedTradesWeekResponse } from "@/lib/featuredTradesWeek"
import MarketingFeedPreviewScope from "@/app/components/landing/v2/MarketingFeedPreviewScope"
import { TRADE_IMAGE_MEDIA_FRAME_CLASS } from "@/lib/tradeImageAspect"
import { supabase } from "@/lib/supabaseClient"
import LandingExploreLink from "@/app/components/landing/v2/LandingExploreLink"
import { useUserProfile } from "@/lib/useUserProfile"

const FeedPostDetailModal = dynamic(
  () => import("@/app/components/feed/FeedPostDetailModal")
)

type FeaturedSlot = {
  key: "bestPnl" | "highestRr"
  label: string
  description: string
  badge: string
  badgeClassName: string
  post: FeedItem | null
}

function featuredSlotMeta(featured: FeaturedTradesWeekResponse): Omit<FeaturedSlot, "post">[] {
  const weekly =
    !featured.isHistoricalPeriod &&
    featured.sectionTitle.toLowerCase().includes("week")
  const periodHint = weekly ? " this period" : " in this period"

  return [
    {
      key: "bestPnl",
      label: "Best overall performance",
      description: `Top public trade by P&L${periodHint}, logged on TradeTraxs and shared to the Feed.`,
      badge: "Top P&L",
      badgeClassName: "tt-mkt-badge tt-mkt-badge--warm",
    },
    {
      key: "highestRr",
      label: "Highest risk:reward",
      description: `Best R:R on a distinct public trade${periodHint}, separate from the top P&L pick.`,
      badge: "Top R:R",
      badgeClassName: "tt-mkt-badge tt-mkt-badge--accent",
    },
  ]
}

function FeaturedTradePlaceholder() {
  return (
    <div className="tt-mkt-card tt-featured-trade-placeholder">
      <p className="text-base font-medium text-gray-200">
        No featured trades yet.
      </p>
      <p className="mt-2 max-w-sm text-sm leading-relaxed text-gray-400">
        Log great trades and yours could be featured next.
      </p>
    </div>
  )
}

function FeaturedTradeCardShell({
  label,
  description,
  badge,
  badgeClassName,
  children,
}: {
  label: string
  description: string
  badge: string
  badgeClassName: string
  children: ReactNode
}) {
  return (
    <div className="tt-featured-trade-card flex h-full flex-col">
      <div className="tt-featured-trade-card-head">
        <span
          className={`tt-featured-trade-card-badge ${badgeClassName}`}
        >
          {badge}
        </span>
        <h3 className="tt-featured-trade-card-title">{label}</h3>
        <p className="tt-featured-trade-card-desc">{description}</p>
      </div>
      <div className="tt-featured-trade-card-body">{children}</div>
    </div>
  )
}

async function loadTradePostEngagement(
  postId: string,
  userId: string | null
): Promise<{ likeMeta: FeedLikeMeta; comments: any[] }> {
  const [{ data: likesRows }, commentsResult] = await Promise.all([
    supabase.from("likes").select("post_id, user_id").eq("post_id", postId),
    queryFeedComments((select) =>
      supabase
        .from("comments")
        .select(select)
        .eq("post_id", postId)
        .order("created_at", { ascending: true })
    ),
  ])

  const likeMeta: FeedLikeMeta = { count: 0, liked: false }
  for (const row of likesRows ?? []) {
    likeMeta.count += 1
    if (userId && row.user_id === userId) likeMeta.liked = true
  }

  return {
    likeMeta,
    comments: (commentsResult.data as any[]) ?? [],
  }
}

export default function LandingFeaturedTradesSection({
  initialFeatured,
  layout = "standalone",
}: {
  initialFeatured: FeaturedTradesWeekResponse
  layout?: "standalone" | "community"
}) {
  const inCommunity = layout === "community"
  const { user } = useUserProfile()
  const [featured, setFeatured] = useState<FeaturedTradesWeekResponse>(initialFeatured)
  const [loaded, setLoaded] = useState(true)
  const [selectedPost, setSelectedPost] = useState<FeedItem | null>(null)
  const [likeMeta, setLikeMeta] = useState<FeedLikeMeta>(EMPTY_LIKE_META)
  const [comments, setComments] = useState<any[]>(EMPTY_COMMENTS)
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const draftSyncRef = useRef<Record<string, string>>({})
  const openCommentsRef = useRef<Record<string, boolean>>({})

  useEffect(() => {
    setFeatured(initialFeatured)
    setLoaded(true)
  }, [initialFeatured])

  const slots: FeaturedSlot[] = featuredSlotMeta(featured).map((slot) => ({
    ...slot,
    post:
      slot.key === "bestPnl"
        ? featured.bestPnlPost
        : featured.highestRrPost,
  }))

  const hasAnyFeatured = slots.some((slot) => slot.post != null)

  const handleSelectPost = useCallback(
    (post: FeedItem) => {
      setSelectedPost(post)
      setLikeMeta(EMPTY_LIKE_META)
      setComments(EMPTY_COMMENTS)
      void loadTradePostEngagement(String(post.id), user?.id ?? null).then(
        ({ likeMeta: nextLikeMeta, comments: nextComments }) => {
          setLikeMeta(nextLikeMeta)
          setComments(nextComments)
        }
      )
    },
    [user?.id]
  )

  const handleCloseModal = useCallback(() => {
    setSelectedPost(null)
  }, [])

  const handleToggleLike = useCallback(
    async (post: FeedItem) => {
      if (!user?.id) return
      const pid = String(post.id)
      const current = likeMeta
      if (current.liked) {
        await supabase.from("likes").delete().eq("post_id", pid).eq("user_id", user.id)
        setLikeMeta({
          count: Math.max(0, current.count - 1),
          liked: false,
        })
        return
      }
      const { error } = await supabase
        .from("likes")
        .insert({ post_id: pid, user_id: user.id })
      if (!error) {
        setLikeMeta({
          count: current.count + 1,
          liked: true,
        })
      }
    },
    [likeMeta, user?.id]
  )

  const handleSubmitComment = useCallback(
    async (post: FeedItem, text: string) => {
      if (!user?.id || !text.trim()) return false
      setCommentSubmitting(true)
      const pid = String(post.id)
      const { data, error } = await supabase
        .from("comments")
        .insert({
          post_id: pid,
          user_id: user.id,
          content: text.trim(),
        })
        .select()
        .single()
      setCommentSubmitting(false)
      if (error || !data) return false
      setComments((prev) => [...prev, data])
      return true
    },
    [user?.id]
  )

  return (
    <>
      <section
        id="featured-trades"
        className={`tt-landing-featured-trades relative z-10 ${
          inCommunity ? "tt-community-subsection" : "tt-section"
        }`}
        aria-labelledby="featured-trades-heading"
      >
        <div className={inCommunity ? "mx-auto w-full max-w-7xl px-4 md:px-6" : "tt-section-inner"}>
          <div
            className={`mx-auto max-w-3xl text-center ${
              inCommunity ? "tt-community-subsection-head" : ""
            }`}
          >
            {inCommunity ? (
              <div className="tt-community-featured-head">
                <h3 id="featured-trades-heading" className="tt-community-subsection-title">
                  {featured.sectionTitle}
                </h3>
                <LandingExploreLink destination="feed" />
              </div>
            ) : (
              <h2 id="featured-trades-heading" className="tt-section-title">
                {featured.sectionTitle}
              </h2>
            )}
            <p
              className={`tt-section-lede tt-section-lede--center mx-auto ${
                inCommunity ? "mt-2 md:mt-3" : ""
              }`}
            >
              {featured.sectionLead}
            </p>
          </div>

          <div
            className={`tt-featured-trades-grid ${
              inCommunity ? "mt-6 md:mt-8" : "tt-featured-trades-grid--spaced"
            }`}
          >
            {hasAnyFeatured || !loaded ? (
              slots.map((slot) => (
                <FeaturedTradeCardShell
                  key={slot.key}
                  label={slot.label}
                  description={slot.description}
                  badge={slot.badge}
                  badgeClassName={slot.badgeClassName}
                >
                  {slot.post ? (
                    <MarketingFeedPreviewScope>
                      <FeedPostCard
                        post={slot.post}
                        user={user}
                        likeMeta={EMPTY_LIKE_META}
                        comments={EMPTY_COMMENTS}
                        commentSubmitting={false}
                        onSelectPost={handleSelectPost}
                        onOpenComments={handleSelectPost}
                        onToggleLike={() => {}}
                        onSubmitComment={async () => false}
                        onSharePost={() => {}}
                        screenshotFixedFrameClassName={
                          TRADE_IMAGE_MEDIA_FRAME_CLASS
                        }
                      />
                    </MarketingFeedPreviewScope>
                  ) : loaded ? (
                    <FeaturedTradePlaceholder />
                  ) : (
                    <div className="tt-mkt-card overflow-hidden" aria-hidden>
                      <div className={TRADE_IMAGE_MEDIA_FRAME_CLASS} />
                      <div className="space-y-3 p-4">
                        <div className="h-4 w-1/3 rounded bg-white/10" />
                        <div className="h-3 w-2/3 rounded bg-white/5" />
                      </div>
                    </div>
                  )}
                </FeaturedTradeCardShell>
              ))
            ) : (
              <div className="md:col-span-2">
                <FeaturedTradePlaceholder />
              </div>
            )}
          </div>
        </div>
      </section>

      {selectedPost ? (
        <FeedPostDetailModal
          post={selectedPost}
          user={user}
          comments={comments}
          commentCount={comments.length}
          likeMeta={likeMeta}
          commentSubmitting={commentSubmitting}
          draftSyncRef={draftSyncRef}
          openCommentsRef={openCommentsRef}
          onClose={handleCloseModal}
          onToggleLike={handleToggleLike}
          onSubmitComment={handleSubmitComment}
          onSharePost={() => {}}
        />
      ) : null}
    </>
  )
}
