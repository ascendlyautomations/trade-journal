"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import EmptyState from "@/app/components/ui/EmptyState"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import StorageImage from "@/app/components/ui/StorageImage"
import type { FeedItem } from "@/app/components/feed/feedPostHelpers"
import { fetchExploreDiscoverPosts } from "@/lib/exploreDiscoverFeed"
import {
  buildFeedGlobalHomeHref,
  exploreFeedItemAuthor,
  exploreFeedItemHref,
  exploreFeedItemKindLabel,
  exploreFeedItemPreviewUrl,
  exploreFeedItemShowUsername,
  exploreFeedItemSnippet,
} from "@/lib/exploreDiscoverPostPresentation"
import { supabase } from "@/lib/supabaseClient"
import { EXPLORE_V2_PANEL_CLASS } from "@/lib/exploreUi"
import ExploreDiscoverSectionHead from "@/app/components/explore/ExploreDiscoverSectionHead"

type Props = {
  currentUserId: string | null
}

export default function ExploreDiscoverPostsSection({ currentUserId }: Props) {
  const [items, setItems] = useState<FeedItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)
    void fetchExploreDiscoverPosts(supabase, currentUserId)
      .then((posts) => {
        if (!cancelled) setItems(posts)
      })
      .catch(() => {
        if (!cancelled) {
          setItems([])
          setError("Couldn't load posts. Please try again.")
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [currentUserId])

  return (
    <section className={EXPLORE_V2_PANEL_CLASS} aria-labelledby="explore-discover-posts-heading">
      <ExploreDiscoverSectionHead
        titleId="explore-discover-posts-heading"
        title="Discover Posts"
        subtitle="Public trades, breakdowns, screenshots and clips from the community"
        viewAllLabel="View Feed"
        viewAllHref={buildFeedGlobalHomeHref()}
      />

      {loading ? (
        <div className="tt-explore-v2-discover-post-grid">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="tt-explore-v2-discover-post-card h-[168px] animate-pulse bg-[color:var(--tt-surface-nested)]"
            />
          ))}
        </div>
      ) : error ? (
        <EmptyState title="Couldn't load posts" description={error} className="py-6" />
      ) : items.length === 0 ? (
        <EmptyState
          title="No public posts yet"
          description="When traders share public trades and updates, they'll show up here."
          className="py-6"
        />
      ) : (
        <div className="tt-explore-v2-discover-post-grid">
          {items.map((item) => {
            const href = exploreFeedItemHref(item)
            const preview = exploreFeedItemPreviewUrl(item)
            const author = exploreFeedItemAuthor(item)
            const snippet = exploreFeedItemSnippet(item)
            const kind = exploreFeedItemKindLabel(item)
            const showUsername = exploreFeedItemShowUsername(author)

            return (
              <Link
                key={`${item.feedKind}:${item.id}`}
                href={href}
                prefetch={false}
                className={`tt-explore-v2-discover-post-card${
                  preview ? "" : " tt-explore-v2-discover-post-card--text-only"
                }`}
              >
                {preview ? (
                  <div className="tt-explore-v2-discover-post-card__media">
                    <StorageImage
                      src={preview}
                      alt=""
                      preset="feed-thumb"
                      className="h-full w-full object-cover"
                      sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                    />
                    <span className="tt-explore-v2-discover-post-card__kind">{kind}</span>
                  </div>
                ) : (
                  <span className="tt-explore-v2-discover-post-card__kind tt-explore-v2-discover-post-card__kind--inline">
                    {kind}
                  </span>
                )}
                <div className="tt-explore-v2-discover-post-card__body">
                  <div className="flex min-w-0 items-center gap-2">
                    <ProfileAvatarImg
                      src={author.avatarUrl}
                      className="h-7 w-7 shrink-0 border border-[color:var(--tt-border)]"
                      displaySizePx={28}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[color:var(--tt-text)]">
                        {author.name}
                      </p>
                      {showUsername ? (
                        <p className="truncate text-[11px] text-[color:var(--tt-text-muted)]">
                          @{author.username}
                        </p>
                      ) : null}
                    </div>
                  </div>
                  {snippet ? (
                    <p
                      className={
                        preview
                          ? "mt-1.5 line-clamp-2 text-xs leading-snug text-[color:var(--tt-text-secondary)]"
                          : "mt-2 line-clamp-4 text-sm leading-snug text-[color:var(--tt-text-secondary)]"
                      }
                    >
                      {snippet}
                    </p>
                  ) : null}
                </div>
              </Link>
            )
          })}
        </div>
      )}
    </section>
  )
}