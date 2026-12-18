"use client"

import type { ChangeEvent, RefObject } from "react"
import FollowButton from "@/app/components/FollowButton"
import StoryAvatarRing from "@/app/components/feed/StoryAvatarRing"
import StoryPlusBadge from "@/app/components/feed/StoryPlusBadge"
import ProfileCreateMenu from "@/app/components/profile/ProfileCreateMenu"
import ProfileVisitorModerationMenu from "@/app/components/profile/ProfileVisitorModerationMenu"
import type { ProfileHeaderData } from "@/app/components/profile/profileTypes"
import { normalizeTraderType } from "@/lib/traderType"
import Link from "next/link"
import { BarChart3, ChevronRight, Settings, TrendingUp } from "lucide-react"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import MobileWebProfileStatsRow from "./MobileWebProfileStatsRow"
import EngagementShareButton from "@/app/components/EngagementShareButton"

type MobileWebProfileHeaderProps = {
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
  onShareProfile?: () => void
  onCreateStory: () => void
  onCreatePost: () => void
  onCreateReel: () => void
  onCreateQuickTrade: () => void
  onCreateRoom: () => void
  onViewRoom: () => void
  overviewVisible: boolean
  overviewPublicHeaderOnly?: boolean
  overviewIsPrivate: boolean
  overviewTotalTrades: number
  overviewWinRate: number
  overviewTotalPnl: number
  overviewPayoutTotal: number | null
  overviewAverageRr: number | null
  overviewStreakLabel: string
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
    profile.trading_style?.trim() || profile.trading_model?.trim() || "—",
  ]
  const traderType = normalizeTraderType(profile.trader_type)
  if (traderType) parts.push(traderType)
  const market = profile.primary_market?.trim()
  if (market) parts.push(market)
  parts.push(getExperience(profile.started_trading) || "N/A")
  return parts.join(" · ")
}

function compactCount(value: number): string {
  if (!Number.isFinite(value)) return "0"
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (value >= 10_000) return `${Math.round(value / 1000)}K`
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`
  return String(value)
}

const CHIP_OUTLINE =
  "inline-flex h-8 min-h-11 flex-1 items-center justify-center gap-1 rounded-[14px] border border-border bg-transparent px-2.5 text-[13px] font-semibold text-[color:var(--tt-text,#1f2328)]"

export default function MobileWebProfileHeader({
  profile,
  currentUserId,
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
  onOpenStory,
  onFollowingChange,
  onRequestedChange,
  onMessage,
  onOpenFollowers,
  onOpenFollowing,
  onEditProfile,
  onShareProfile,
  onStoryFileSelect,
  onCreateStory,
  onCreatePost,
  onCreateReel,
  onCreateQuickTrade,
  onCreateRoom,
  onViewRoom,
  overviewVisible,
  overviewPublicHeaderOnly = false,
  overviewIsPrivate,
  overviewTotalTrades,
  overviewWinRate,
  overviewTotalPnl,
  overviewPayoutTotal,
  overviewAverageRr,
  overviewStreakLabel,
}: MobileWebProfileHeaderProps) {
  const isOwnProfile = currentUserId === profile.id
  const followsYou = followsYouIds.has(profile.id)
  const bio = profile.bio?.trim() ?? ""
  const showRoomRow = isOwnProfile || canShowVisitorRoomCta

  return (
    <header
      className="tt-profile-v2-header relative px-0 py-0 sm:px-0"
      {...(isOwnProfile ? { "data-tt-tour-target": "profileIdentity" } : {})}
    >
      {isOwnProfile ? (
        <div className="absolute left-0 top-0 z-10 flex items-center gap-0.5">
          {isBackendV2Enabled("profileInsights") ? (
            <Link
              href="/profile/insights"
              prefetch={false}
              data-tt-tour-target="profileInsights"
              data-tt-tour-prefer="compact"
              className="tt-mobile-web-hit flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--tt-text,#1f2328)] active:bg-black/5"
              aria-label="Insights"
            >
              <BarChart3 className="h-5 w-5" strokeWidth={2} aria-hidden />
            </Link>
          ) : null}
        </div>
      ) : null}
      {isOwnProfile ? (
        <div className="absolute right-0 top-0 z-10 flex items-center gap-0.5">
          <Link
            href="/settings"
            prefetch={false}
            data-tt-tour-target="profileSettings"
            data-tt-tour-prefer="compact"
            className="tt-mobile-web-hit flex h-11 w-11 items-center justify-center rounded-full text-[color:var(--tt-text,#1f2328)] active:bg-black/5"
            aria-label="Settings"
          >
            <Settings className="h-5 w-5" strokeWidth={2} aria-hidden />
          </Link>
          <ProfileCreateMenu
            onCreateStory={onCreateStory}
            onCreatePost={onCreatePost}
            onCreateReel={onCreateReel}
            onCreateQuickTrade={onCreateQuickTrade}
          />
        </div>
      ) : null}

      {isOwnProfile ? (
        <input
          id="storyUploadInput"
          type="file"
          accept="image/*,video/mp4,video/quicktime,.mp4,.mov"
          className="hidden"
          onChange={onStoryFileSelect}
        />
      ) : null}
      <div className="flex items-center gap-3">
        <div className="relative shrink-0">
          {hasActiveStory ? (
            <button
              type="button"
              onClick={onOpenStory}
              className="rounded-full outline-none focus-visible:ring-2 focus-visible:ring-[#4EC4E0]/60"
              aria-label={`View ${profile.username || "user"}'s story`}
            >
              <StoryAvatarRing
                profile={profile}
                hasActiveStory
                priority
                displaySizePx={88}
                sizeClassName="h-[88px] w-[88px]"
              />
            </button>
          ) : (
            <StoryAvatarRing
              profile={profile}
              hasActiveStory={false}
              priority
              displaySizePx={88}
              sizeClassName="h-[88px] w-[88px]"
            />
          )}
          {isOwnProfile ? (
            <StoryPlusBadge onClick={onCreateStory} />
          ) : null}
        </div>

        <div
          className={`min-w-0 flex-1 ${isOwnProfile ? "pr-[5.75rem]" : ""}`}
        >
          <h1 className="truncate text-base font-semibold leading-tight tracking-tight text-[color:var(--tt-text,#1f2328)] min-[380px]:text-[1.1875rem]">
            {profile.name || profile.username || "User"}
          </h1>
          {profile.username ? (
            <p className="truncate text-[13px] text-[color:var(--tt-text-muted,#57606a)] min-[380px]:text-[14px]">
              {formatUsernameHandle(profile.username)}
            </p>
          ) : null}
          {followsYou && !isOwnProfile ? (
            <p className="text-[11px] font-medium text-[color:var(--tt-text-muted,#57606a)]">
              Follows you
            </p>
          ) : null}
          <p className="mt-0.5 line-clamp-2 text-[13px] text-[color:var(--tt-text-muted,#57606a)]">
            {formatProfileMetadataLine(profile)}
          </p>
          <p className="mt-1 flex flex-wrap items-center gap-1 text-[13px] font-medium text-[color:var(--tt-text,#1f2328)]">
            <button
              type="button"
              onClick={onOpenFollowers}
              className="min-h-11 tabular-nums"
            >
              {metaLoading ? "—" : compactCount(followersCount)} Followers
            </button>
            <span aria-hidden className="text-[color:var(--tt-text-muted,#57606a)]">
              •
            </span>
            <button
              type="button"
              onClick={onOpenFollowing}
              className="min-h-11 tabular-nums"
            >
              {metaLoading ? "—" : compactCount(followingCount)} Following
            </button>
          </p>
        </div>
      </div>

      <MobileWebProfileStatsRow
        visible={overviewVisible}
        publicHeaderOnly={overviewPublicHeaderOnly}
        isPrivate={overviewIsPrivate}
        totalTrades={overviewTotalTrades}
        winRate={overviewWinRate}
        totalPnl={overviewTotalPnl}
        payoutTotal={overviewPayoutTotal}
        averageRr={overviewAverageRr}
        streakLabel={overviewStreakLabel}
      />

      {bio ? (
        <p className="mt-1 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-[color:var(--tt-text,#1f2328)]">
          {bio}
        </p>
      ) : null}

      <div className="tt-profile-v2-visitor-actions mt-2 w-full min-w-0">
        {isOwnProfile ? (
          <>
            <button
              type="button"
              onClick={onEditProfile}
              className={`${CHIP_OUTLINE} min-w-0 flex-1`}
            >
              Edit Profile
            </button>
            {onShareProfile ? (
              <EngagementShareButton
                appearance="profileHeader"
                onClick={() => onShareProfile()}
              />
            ) : null}
          </>
        ) : currentUserId ? (
          <>
            <FollowButton
              variant="profileV2"
              targetUserId={profile.id}
              currentUserId={currentUserId}
              targetIsPrivate={profile.is_private}
              followingIds={followingIds}
              requestedIds={requestedIds}
              followsYouIds={followsYouIds}
              onFollowingChange={onFollowingChange}
              onRequestedChange={onRequestedChange}
              stopPropagation={false}
              className="!min-h-9 !rounded-[var(--tt-radius-md)] !px-2.5 !text-[13px]"
            />
            <button
              type="button"
              onClick={onMessage}
              disabled={messageBusy}
              className={`${CHIP_OUTLINE} shrink-0 disabled:opacity-50`}
            >
              {messageBusy ? "Opening…" : "Message"}
            </button>
            {onShareProfile ? (
              <EngagementShareButton
                appearance="profileHeader"
                onClick={() => onShareProfile()}
              />
            ) : null}
            <ProfileVisitorModerationMenu
              profileId={profile.id}
              displayName={profile.name || profile.username}
              viewerUserId={currentUserId}
              triggerVariant="profileHeader"
            />
          </>
        ) : null}
      </div>

      {showRoomRow ? (
        <button
          type="button"
          onClick={isOwnProfile ? (hasRoom ? onViewRoom : onCreateRoom) : onViewRoom}
          data-tt-tour-target="profileTradeRoom"
          className="mt-2 flex min-h-11 w-full items-center gap-2 rounded-[18px] border border-border bg-transparent px-3 py-2 text-left dark:bg-surface-elevated"
        >
          <TrendingUp className="h-4 w-4 shrink-0 text-info" strokeWidth={2.25} aria-hidden />
          <span className="min-w-0 flex-1 text-[15px] text-[color:var(--tt-text,#1f2328)]">
            {isOwnProfile
              ? hasRoom
                ? "View Trade Room"
                : "Create Trade Room"
              : "View Trade Room"}
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-[color:var(--tt-text-muted,#57606a)]" aria-hidden />
        </button>
      ) : null}
    </header>
  )
}
