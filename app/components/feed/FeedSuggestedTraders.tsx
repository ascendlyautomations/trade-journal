"use client"

import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import FollowButton from "@/app/components/FollowButton"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import Skeleton from "@/app/components/ui/Skeleton"
import {
  fetchSuggestedTraderPool,
  selectSuggestedTraders,
  SUGGESTED_TRADERS_LIMIT,
  type SuggestedTrader,
} from "@/lib/feedSuggestedTraders"
import { normalizeTraderType } from "@/lib/traderType"
import { profilePath } from "@/lib/profileRoutes"
import { isNativeIos } from "@/lib/nativePlatform"
import { scheduleDeferredWork } from "@/lib/scheduleDeferredWork"
import { supabase } from "@/lib/supabaseClient"

type FeedSuggestedTradersProps = {
  viewerId: string
  followingIds: readonly string[]
  onFollowingChange: (targetUserId: string, following: boolean) => void
  discoveryActive?: boolean
}

function traderContext(profile: SuggestedTrader): string | null {
  const traderType = normalizeTraderType(profile.trader_type)
  const style = profile.trading_style?.trim() || null
  const parts = [traderType || null, style].filter(Boolean)
  return parts.length > 0 ? parts.join(" · ") : null
}

export default function FeedSuggestedTraders({
  viewerId,
  followingIds,
  onFollowingChange,
  discoveryActive = false,
}: FeedSuggestedTradersProps) {
  const [pool, setPool] = useState<SuggestedTrader[] | null>(null)
  const [blockedIds, setBlockedIds] = useState<string[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)

  useEffect(() => {
    if (!discoveryActive) return
    let cancelled = false
    let started = false

    const load = () => {
      if (cancelled || started || isNativeIos() || !discoveryActive) return
      started = true
      scheduleDeferredWork(() => {
        if (cancelled) return
        void fetchSuggestedTraderPool(supabase, viewerId).then((result) => {
          if (cancelled) return
          setLoadError(
            result.profiles.length === 0 && result.fetchFailed
              ? "Couldn't load suggestions."
              : null
          )
          setPool(result.profiles)
          setBlockedIds(result.blockedIds)
        })
      })
    }

    load()
    return () => {
      cancelled = true
    }
  }, [viewerId, discoveryActive])

  const followingSet = useMemo(() => new Set(followingIds), [followingIds])

  const traders = useMemo(() => {
    if (!pool) return []
    return selectSuggestedTraders(pool, {
      viewerId,
      followingIds,
      blockedIds,
      limit: SUGGESTED_TRADERS_LIMIT,
    })
  }, [pool, viewerId, followingIds, blockedIds])

  if (pool && traders.length === 0 && !loadError) return null

  return (
    <section
      aria-label="Suggested Traders"
      className="tt-feed-v2-rail-panel"
    >
      <div className="tt-feed-v2-rail-panel-header flex items-center justify-between gap-3">
        <h2 className="tt-feed-v2-rail-title">Suggested Traders</h2>
        <Link
          href="/explore"
          prefetch={false}
          className="tt-feed-v2-rail-link shrink-0"
        >
          See All
        </Link>
      </div>

      {loadError ? (
        <p className="text-xs text-[color:var(--tt-text-muted)]">{loadError}</p>
      ) : pool == null ? (
        <div className="space-y-3" aria-hidden="true">
          {Array.from({ length: 5 }, (_, index) => (
            <div key={index} className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-2.5 w-16" />
              </div>
              <Skeleton className="h-7 w-16 shrink-0 rounded-md" />
            </div>
          ))}
        </div>
      ) : (
        <ul className="tt-feed-v2-rail-list space-y-0">
          {traders.map((profile) => {
            const displayName =
              profile.name?.trim() || profile.username?.trim() || "Trader"
            const username = profile.username?.trim()
            const context = traderContext(profile)
            const href = profilePath({
              id: profile.id,
              username: profile.username,
            })

            return (
              <li key={profile.id}>
                <div className="tt-feed-v2-rail-row">
                <Link href={href} prefetch={false} className="shrink-0">
                  <ProfileAvatarImg
                    src={profile.avatar_url}
                    className="tt-feed-v2-rail-avatar h-9 w-9"
                  />
                </Link>
                <div className="min-w-0 flex-1">
                  <Link href={href} prefetch={false} className="block min-w-0">
                    <p className="tt-feed-v2-rail-primary truncate">
                      {displayName}
                    </p>
                    {username ? (
                      <p className="tt-feed-v2-rail-secondary truncate">
                        @{username}
                      </p>
                    ) : null}
                  </Link>
                  {context ? (
                    <p className="tt-feed-v2-rail-tertiary truncate">{context}</p>
                  ) : null}
                </div>
                <FollowButton
                  targetUserId={profile.id}
                  currentUserId={viewerId}
                  targetIsPrivate={false}
                  followingIds={followingSet}
                  onFollowingChange={onFollowingChange}
                  className="tt-feed-v2-rail-follow"
                />
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
