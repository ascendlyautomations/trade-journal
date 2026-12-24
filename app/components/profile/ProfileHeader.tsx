"use client"

import type { ChangeEvent, RefObject } from "react"
import FollowButton from "@/app/components/FollowButton"
import StoryAvatarRing from "@/app/components/feed/StoryAvatarRing"
import StoryPlusBadge from "@/app/components/feed/StoryPlusBadge"
import { PROFILE_PAGE_AVATAR_PX } from "@/app/components/SafeProfileAvatar"
import { normalizeTraderType } from "@/lib/traderType"
import ProfileCreateMenu from "./ProfileCreateMenu"
import ProfileTradeRoomSection from "./ProfileTradeRoomSection"
import ProfileVisitorModerationMenu from "./ProfileVisitorModerationMenu"
import type { ProfileHeaderData } from "./profileTypes"
import Link from "next/link"
import { BarChart3, Settings } from "lucide-react"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import EngagementShareButton from "@/app/components/EngagementShareButton"

export type { ProfileHeaderData } from "./profileTypes"

type ProfileHeaderProps = {
  profile: ProfileHeaderData
  currentUserId: string | null
  storyTriggerRef: RefObject<HTMLDivElement | null>
  hasActiveStory: boolean
  followersCount: number
  followingCount: number
  metaLoading: boolean
  followingIds: Set<string>
  requestedIds: Set<string>
  followsYouIds: Set<string>
  messageBusy: boolean
  hasRoom: boolean
  canShowVisitorRoomCta: boolean
  onStoryFileSelect: (event: ChangeEvent<HTMLInputElement>) => void
  onOpenStory: () => void
  onFollowingChange: (targetUserId: string, following: boolean) => void
  onRequestedChange: (targetUserId: string, requested: boolean) => void
  onMessage: () => void
  onOpenFollowers: () => void
  onOpenFollowing: () => void
  onEditProfile: () => void
  onCreateStory: () => void
  onCreatePost: () => void
  onCreateReel: () => void
  onCreateQuickTrade: () => void
  onCreateRoom: () => void
  onViewRoom: () => void
  onShareProfile?: () => void
}

function getExperience(startDate: string | null | undefined) {
  if (!startDate) return ""

  const start = new Date(startDate)
  if (Number.isNaN(start.getTime())) return ""

  const now = new Date()
  const months =
    (now.getFullYear() - start.getFullYear()) * 12 +
    (now.getMonth() - start.getMonth())
  const years = Math.floor(months / 12)
  const remainingMonths = months % 12

  return `${years}y ${remainingMonths}m`
}

function formatUsernameHandle(username: string) {
  const trimmed = username.trim()
  if (!trimmed) return ""
  return trimmed.startsWith("@") ? trimmed : `@${trimmed}`
}

function formatProfileMetadataLine(profile: ProfileHeaderData) {
  const parts: string[] = [
    profile.trading_style?.trim() ||
      profile.trading_model?.trim() ||
      "—",
  ]
  const traderType = normalizeTraderType(profile.trader_type)
  if (traderType) parts.push(traderType)
  const market = profile.primary_market?.trim()
  if (market) parts.push(market)
  parts.push(getExperience(profile.started_trading) || "N/A")
  return parts.join(" • ")
}

export default function ProfileHeader({
  profile,
  currentUserId,
  storyTriggerRef,
  hasActiveStory,
  followersCount,
  followingCount,
  metaLoading,
  followingIds,
  requestedIds,
  followsYouIds,
  messageBusy,
  hasRoom,
  canShowVisitorRoomCta,
  onStoryFileSelect,
  onOpenStory,
  onFollowingChange,
  onRequestedChange,
  onMessage,
  onOpenFollowers,
  onOpenFollowing,
  onEditProfile,
  onCreateStory,
  onCreatePost,
  onCreateReel,
  onCreateQuickTrade,
  onCreateRoom,
  onViewRoom,
  onShareProfile,
}: ProfileHeaderProps) {
  const isOwnProfile = currentUserId === profile.id

  return (
    <header
      className="tt-profile-v2-header"
      {...(isOwnProfile
        ? { "data-tt-tour-target": "profileIdentity" }
        : {})}
    >
      {isOwnProfile ? (
        <input
          id="storyUploadInput"
          type="file"
          accept="image/*,video/mp4,video/quicktime,.mp4,.mov"
          className="hidden"
          onChange={onStoryFileSelect}
        />
      ) : null}

      <div className="tt-profile-v2-header-grid">
        <div className="tt-profile-v2-header-main">
          <div ref={storyTriggerRef} className="relative shrink-0 self-center sm:self-start">
            {hasActiveStory ? (
              <button
                type="button"
                onClick={onOpenStory}
                className="rounded-full outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-[var(--tt-ring)]"
                aria-label={`View ${profile.username || "user"}'s story`}
              >
                <StoryAvatarRing
                  profile={profile}
                  hasActiveStory
                  priority
                  displaySizePx={PROFILE_PAGE_AVATAR_PX}
                  sizeClassName="h-16 w-16 sm:h-20 sm:w-20"
                />
              </button>
            ) : (
              <StoryAvatarRing
                profile={profile}
                hasActiveStory={false}
                priority
                displaySizePx={PROFILE_PAGE_AVATAR_PX}
                sizeClassName="h-16 w-16 sm:h-20 sm:w-20"
              />
            )}
            {isOwnProfile ? (
              <StoryPlusBadge onClick={onCreateStory} />
            ) : null}
          </div>

          <div className="tt-profile-v2-identity">
            <div className="flex flex-wrap items-baseline justify-start gap-x-2 gap-y-0.5">
              <h2 className="tt-profile-v2-name">
                {profile.name || profile.username || "User"}
              </h2>
              {profile.username ? (
                <span className="tt-profile-v2-username">
                  {formatUsernameHandle(profile.username)}
                </span>
              ) : null}
            </div>

            {!isOwnProfile && followsYouIds.has(profile.id) ? (
              <p className="tt-profile-v2-follows-you">Follows you</p>
            ) : null}

            <p className="tt-profile-v2-social-counts">
              <button type="button" onClick={onOpenFollowers}>
                {metaLoading ? (
                  <span className="tt-profile-v2-skeleton-pill" aria-hidden />
                ) : (
                  followersCount
                )}{" "}
                Followers
              </button>
              <span aria-hidden>•</span>
              <button type="button" onClick={onOpenFollowing}>
                {metaLoading ? (
                  <span className="tt-profile-v2-skeleton-pill" aria-hidden />
                ) : (
                  followingCount
                )}{" "}
                Following
              </button>
            </p>

            <p className="tt-profile-v2-meta-line">
              {formatProfileMetadataLine(profile)}
            </p>

            <p className="tt-profile-v2-bio">
              {profile.bio?.trim() || "No bio yet"}
            </p>

            <ProfileTradeRoomSection
              isOwnProfile={isOwnProfile}
              hasRoom={hasRoom}
              canShowVisitorRoomCta={canShowVisitorRoomCta}
              onCreateRoom={onCreateRoom}
              onViewRoom={onViewRoom}
            />
          </div>
        </div>

        <div className="tt-profile-v2-header-actions">
          {isOwnProfile ? (
            <div className="tt-profile-v2-owner-actions">
              {isBackendV2Enabled("profileInsights") ? (
                <Link
                  href="/profile/insights"
                  prefetch={false}
                  data-tt-tour-target="profileInsights"
                  data-tt-tour-prefer="compact"
                  className="tt-profile-v2-insights-link shrink-0"
                  aria-label="Insights"
                >
                  <BarChart3 className="h-3.5 w-3.5" aria-hidden />
                  Insights
                </Link>
              ) : null}
              <button
                type="button"
                onClick={onEditProfile}
                className="tt-profile-v2-btn-secondary tt-profile-v2-owner-action-btn shrink-0"
              >
                Edit Profile
              </button>
              {onShareProfile ? (
                <EngagementShareButton
                  appearance="profileHeader"
                  ariaLabel="Share profile"
                  title="Share profile"
                  className="shrink-0"
                  onClick={() => onShareProfile()}
                />
              ) : null}
              <Link
                href="/settings"
                prefetch={false}
                data-tt-tour-target="profileSettings"
                data-tt-tour-prefer="compact"
                className="tt-profile-v2-header-icon-btn shrink-0"
                aria-label="Settings"
              >
                <Settings className="h-4 w-4" aria-hidden />
                <span className="sr-only">Settings</span>
              </Link>
              <ProfileCreateMenu
                profileV2
                headerAction
                onCreateStory={onCreateStory}
                onCreatePost={onCreatePost}
                onCreateReel={onCreateReel}
                onCreateQuickTrade={onCreateQuickTrade}
              />
            </div>
          ) : currentUserId ? (
            <div className="tt-profile-v2-visitor-actions">
              <FollowButton
                targetUserId={profile.id}
                currentUserId={currentUserId}
                targetIsPrivate={profile.is_private}
                followingIds={followingIds}
                requestedIds={requestedIds}
                followsYouIds={followsYouIds}
                onFollowingChange={onFollowingChange}
                onRequestedChange={onRequestedChange}
                stopPropagation={false}
                variant="profileV2"
              />
              <button
                type="button"
                onClick={onMessage}
                disabled={messageBusy}
                className="tt-profile-v2-btn-secondary tt-profile-v2-owner-action-btn shrink-0"
              >
                {messageBusy ? "Opening…" : "Message"}
              </button>
              {onShareProfile ? (
                <EngagementShareButton
                  appearance="profileHeader"
                  className="shrink-0"
                  onClick={() => onShareProfile()}
                />
              ) : null}
              <ProfileVisitorModerationMenu
                profileId={profile.id}
                displayName={profile.name || profile.username}
                viewerUserId={currentUserId}
                triggerVariant="profileHeader"
              />
            </div>
          ) : null}
        </div>
      </div>
    </header>
  )
}