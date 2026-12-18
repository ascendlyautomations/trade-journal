"use client"

import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import FollowButton from "@/app/components/FollowButton"
import {
  type ExploreProfile,
  type TraderTradeMeta,
} from "@/lib/exploreDiscover"
import { countNoun } from "@/lib/countNoun"
import { profilePath } from "@/lib/profileRoutes"
import { normalizeTraderType } from "@/lib/traderType"
import { tradingSessionDisplayName } from "@/lib/tradingSession"

type ExploreTraderCardProps = {
  profile: ExploreProfile
  tradeMeta?: TraderTradeMeta
  currentUserId: string | null
  followingIds: Set<string>
  requestedIds: Set<string>
  followsYouIds: Set<string>
  onFollowingChange: (userId: string, following: boolean) => void
  onRequestedChange: (userId: string, requested: boolean) => void
  eagerAvatar?: boolean
}

export default function ExploreTraderCard({
  profile,
  tradeMeta,
  currentUserId,
  followingIds,
  requestedIds,
  followsYouIds,
  onFollowingChange,
  onRequestedChange,
  eagerAvatar = false,
}: ExploreTraderCardProps) {
  const displayName =
    profile.name?.trim() || profile.username?.trim() || "Trader"
  const username = profile.username?.trim()
  const href = profilePath({ id: profile.id, username: profile.username })
  const traderType = normalizeTraderType(profile.trader_type)
  const whatTheyTrade = traderType
    ? traderType === "Investor"
      ? "Investing"
      : traderType
    : null
  const tradingStyle =
    profile.trading_style?.trim() || profile.trading_model?.trim() || null
  const session = tradeMeta?.dominantSession
    ? tradingSessionDisplayName(tradeMeta.dominantSession)
    : null

  const styleParts: string[] = []
  if (whatTheyTrade) styleParts.push(whatTheyTrade)
  if (tradingStyle) styleParts.push(tradingStyle)
  if (session) styleParts.push(session)

  const followers =
    typeof profile.followers_count === "number" && profile.followers_count > 0
      ? countNoun(profile.followers_count, "follower")
      : null

  const followControl = (
    <FollowButton
      targetUserId={profile.id}
      currentUserId={currentUserId}
      targetIsPrivate={profile.is_private}
      followingIds={followingIds}
      requestedIds={requestedIds}
      followsYouIds={followsYouIds}
      onFollowingChange={onFollowingChange}
      onRequestedChange={onRequestedChange}
      variant="exploreV2"
    />
  )

  const styleLine = styleParts.length > 0 ? styleParts.join(" · ") : null

  return (
    <article className="tt-explore-v2-trader-card">
      <Link href={href} prefetch={false} className="shrink-0 self-center">
        <ProfileAvatarImg
          src={profile.avatar_url}
          className="tt-explore-v2-trader-card__avatar"
          priority={eagerAvatar}
          displaySizePx={44}
        />
      </Link>
      <div className="min-w-0 flex-1 self-center">
        <Link href={href} prefetch={false} className="block min-w-0">
          <p className="truncate text-sm font-semibold leading-tight text-[color:var(--tt-text)]">
            {displayName}
          </p>
          {username ? (
            <p className="truncate text-xs text-[color:var(--tt-text-secondary)]">
              @{username}
            </p>
          ) : null}
        </Link>
        {styleLine ? (
          <p className="mt-0.5 truncate text-xs text-[color:var(--tt-text-muted)]">
            {styleLine}
          </p>
        ) : followers ? (
          <p className="mt-0.5 truncate text-xs text-[color:var(--tt-text-muted)]">
            {followers}
          </p>
        ) : null}
      </div>
      <div className="shrink-0 self-center">{followControl}</div>
    </article>
  )
}