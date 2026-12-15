"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import Skeleton from "@/app/components/ui/Skeleton"
import {
  ExploreLiveTradersFetchError,
  fetchExploreLiveTradersNow,
} from "@/lib/exploreLiveTradersNowClient"
import {
  FEED_LIVE_NOW_LIMIT,
  feedLiveBroadcastHref,
  feedLiveCardTitle,
  feedLiveHostLabel,
  formatFeedLiveViewerCount,
} from "@/lib/feedLiveNowPresentation"
import { isNativeIos } from "@/lib/nativePlatform"
import { scheduleDeferredWork } from "@/lib/scheduleDeferredWork"

type FeedLiveNowProps = {
  discoveryActive?: boolean
}

export default function FeedLiveNow({
  discoveryActive = false,
}: FeedLiveNowProps) {
  const [items, setItems] = useState<
    Awaited<ReturnType<typeof fetchExploreLiveTradersNow>> | null
  >(null)
  const [error, setError] = useState<string | null>(null)
  const [reloadToken, setReloadToken] = useState(0)

  useEffect(() => {
    if (!discoveryActive) return
    let cancelled = false

    scheduleDeferredWork(() => {
      if (cancelled || isNativeIos()) return
      setError(null)
      if (reloadToken === 0) setItems(null)
      void fetchExploreLiveTradersNow(FEED_LIVE_NOW_LIMIT)
        .then((rows) => {
          if (cancelled) return
          setItems(rows.slice(0, FEED_LIVE_NOW_LIMIT))
        })
        .catch((err) => {
          if (cancelled) return
          setItems([])
          if (
            err instanceof ExploreLiveTradersFetchError &&
            err.status === 401
          ) {
            setError(null)
            return
          }
          setError("Couldn't load live broadcasts.")
        })
    })

    return () => {
      cancelled = true
    }
  }, [discoveryActive, reloadToken])

  if (items && items.length === 0 && !error) return null

  return (
    <section aria-label="Live Now" className="tt-feed-v2-rail-panel">
      <div className="tt-feed-v2-rail-panel-header flex items-center justify-between gap-3">
        <h2 className="tt-feed-v2-rail-title">Live Now</h2>
        <Link
          href="/explore"
          prefetch={false}
          className="tt-feed-v2-rail-link shrink-0"
        >
          See All
        </Link>
      </div>

      {items == null ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 2 }, (_, index) => (
            <div key={index} className="space-y-2">
              <Skeleton className="h-3 w-16" />
              <div className="flex items-center gap-2.5">
                <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-32" />
                  <Skeleton className="h-2.5 w-24" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="space-y-2 py-1">
          <p className="text-xs text-[color:var(--tt-text-muted)]">{error}</p>
          <button
            type="button"
            className="tt-feed-v2-rail-link text-left text-xs font-medium"
            onClick={() => setReloadToken((value) => value + 1)}
          >
            Retry
          </button>
        </div>
      ) : (
        <ul className="tt-feed-v2-rail-list space-y-0">
          {items.map((item) => {
            const href = feedLiveBroadcastHref(item)
            const title = feedLiveCardTitle(item)
            const host = feedLiveHostLabel(item)
            const username = item.broadcasterUsername?.trim()
            const viewers = formatFeedLiveViewerCount(item.viewerCount)
            return (
              <li key={item.broadcastSessionId}>
                <Link
                  href={href}
                  prefetch={false}
                  className="tt-feed-v2-rail-row block min-w-0"
                >
                  <span className="tt-feed-v2-rail-live-badge mb-1.5 inline-flex">
                    Live
                  </span>
                  <div className="flex min-w-0 items-start gap-2.5">
                    <ProfileAvatarImg
                      src={item.broadcasterAvatarUrl}
                      className="tt-feed-v2-rail-avatar h-9 w-9 shrink-0"
                    />
                    <span className="min-w-0 flex-1">
                      <span className="tt-feed-v2-rail-primary block truncate">
                        {title}
                      </span>
                      <span className="tt-feed-v2-rail-secondary block truncate">
                        {host}
                        {username ? ` @${username}` : ""}
                      </span>
                      {item.streamTitle?.trim() ? (
                        <span className="tt-feed-v2-rail-tertiary block truncate">
                          {item.roomName}
                        </span>
                      ) : null}
                      {viewers ? (
                        <span className="tt-feed-v2-rail-tertiary block truncate">
                          {viewers}
                        </span>
                      ) : null}
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}