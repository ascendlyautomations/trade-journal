"use client"

import {
  type Achievement,
  badgeIconForKey,
  formatAchievementDate,
  tierClassName,
} from "../../lib/achievements"
import AchievementBadgeLucide from "@/app/components/achievement/AchievementBadgeLucide"
import AchievementPublicContentStack from "@/app/components/achievement/AchievementPublicContentStack"
import { Pin } from "lucide-react"
import { achievementImagePublicUrl } from "../../lib/storagePublicUrl"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import { CONTENT_IMAGE_DISPLAY_PRESET } from "@/lib/contentImagePipeline"

type AchievementCardProps = {
  achievement: Achievement
  featured?: boolean
  showVisibility?: boolean
  onOpenDetail?: (achievement: Achievement) => void
  onEdit?: () => void
  onDelete?: () => void
  mediaPriority?: boolean
  /** Feed uses its own non-cropping derivative. Profile keeps the shared card preset. */
  mediaContext?: "card" | "feed"
  /** Compact /achievements gallery. Does not apply on Profile or Feed. */
  gallery?: boolean
  /** Feed Web V2 — nested in social card; parent owns navigation. */
  feedV2?: boolean
  /** Profile Web V2 gallery — parent owns card chrome. */
  profileV2?: boolean
  /** Pin indicator (showcase pin or legacy is_featured ordering). */
  showPinBadge?: boolean
  /** @deprecated Prefer onOpenDetail — opens the full achievement modal. */
  onImageClick?: (imageSrc: string, achievement: Achievement) => void
}

export default function AchievementCard({
  achievement,
  featured: _featured = false,
  showVisibility = true,
  onOpenDetail,
  onEdit,
  onDelete,
  mediaPriority = false,
  mediaContext = "card",
  gallery = false,
  feedV2 = false,
  profileV2 = false,
  showPinBadge = false,
  onImageClick,
}: AchievementCardProps) {
  const imageSrc = achievementImagePublicUrl(achievement.image_url)

  const openDetail = onOpenDetail
    ? () => onOpenDetail(achievement)
    : onImageClick && imageSrc
      ? () => onImageClick(imageSrc, achievement)
      : undefined

  const imageNode = imageSrc ? (
    <ContentMediaPreview
      src={imageSrc}
      preset={
        mediaContext === "feed"
          ? "feed-card"
          : gallery
            ? "achievement-card"
            : CONTENT_IMAGE_DISPLAY_PRESET
      }
      context={mediaContext}
      alt={achievement.title}
      priority={mediaPriority}
      imageClassName="rounded-md"
    />
  ) : null

  const interactive = openDetail && !feedV2 && !profileV2
  const Root = feedV2 || profileV2 ? "div" : "article"

  if (feedV2) {
    return (
      <div
        className={`tt-feed-v2-achievement-feed-body ${tierClassName(achievement.tier ?? null)}`}
      >
        {imageNode ? (
          <div className="tt-feed-v2-achievement-media">{imageNode}</div>
        ) : null}
        <div className="tt-feed-v2-post-body">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <AchievementPublicContentStack
                achievement={achievement}
                titleClassName="truncate tt-feed-v2-ach-title text-sm font-semibold"
                descriptionClassName="tt-feed-v2-ach-desc tt-ach-desc text-xs"
              />
            </div>
            <span className="shrink-0 text-lg leading-none" aria-hidden>
              {badgeIconForKey(
                achievement.badge_key,
                achievement.achievement_type
              )}
            </span>
          </div>
          <p className="tt-feed-v2-ach-meta mt-1 text-[11px]">
            {formatAchievementDate(achievement.achieved_at)}
          </p>
        </div>
      </div>
    )
  }

  return (
    <Root
      className={
        profileV2
            ? `tt-profile-v2-achievement-card-root ${tierClassName(achievement.tier ?? null)}`
            : `rounded-xl border p-4 ${gallery ? "tt-ach-card--gallery" : ""} ${tierClassName(achievement.tier ?? null)} ${
                interactive
                  ? "cursor-pointer transition hover:border-white/20 hover:bg-white/[0.03]"
                  : ""
              }`
      }
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      onClick={interactive ? () => openDetail() : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                openDetail()
              }
            }
          : undefined
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <AchievementPublicContentStack
            achievement={achievement}
            profileV2={profileV2}
            titleClassName={
              feedV2
                ? "truncate tt-feed-v2-ach-title text-sm font-semibold"
                : profileV2
                  ? "truncate tt-profile-v2-achievement-title"
                  : "truncate text-sm font-semibold text-white"
            }
            descriptionClassName={
              feedV2
                ? "tt-feed-v2-ach-desc tt-ach-desc text-xs"
                : profileV2
                  ? "tt-profile-v2-achievement-desc tt-ach-desc text-xs"
                  : "tt-ach-desc text-xs text-gray-300"
            }
          />
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {showPinBadge ? (
            <Pin
              className="tt-profile-v2-pin-icon h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]"
              strokeWidth={2}
              aria-label="Pinned"
            />
          ) : null}
          {profileV2 ? (
            <AchievementBadgeLucide achievement={achievement} />
          ) : (
            <span className="text-lg leading-none" aria-hidden>
              {badgeIconForKey(
                achievement.badge_key,
                achievement.achievement_type
              )}
            </span>
          )}
        </div>
      </div>

      <p
        className={
          feedV2
            ? "tt-feed-v2-ach-meta mt-1 text-[11px]"
            : profileV2
              ? "tt-profile-v2-achievement-meta mt-1"
              : "mt-1 text-[11px] text-gray-400"
        }
      >
        {formatAchievementDate(achievement.achieved_at)}
        {showVisibility && !profileV2
          ? ` • ${achievement.is_public ? "Public" : "Private"}`
          : null}
      </p>

      {imageNode ? (
        onOpenDetail ? (
          <div className="mt-2">{imageNode}</div>
        ) : onImageClick ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onImageClick(imageSrc!, achievement)
            }}
            className="group mt-2 block w-full text-left transition group-hover:brightness-110"
            aria-label={`Open image for ${achievement.title}`}
          >
            {imageNode}
          </button>
        ) : (
          <div
            className={
              profileV2 ? "tt-profile-v2-achievement-media" : "mt-2"
            }
          >
            {imageNode}
          </div>
        )
      ) : profileV2 ? (
        <p className="tt-profile-v2-achievement-no-media">No image uploaded</p>
      ) : null}

      {onEdit || onDelete ? (
        <div
          className="tt-ach-actions mt-3 flex gap-2"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {onEdit ? (
            <button
              type="button"
              onClick={onEdit}
              className="rounded-md border border-white/20 px-2 py-1 text-xs hover:bg-white/10"
            >
              Edit
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="rounded-md border border-red-400/40 px-2 py-1 text-xs text-red-300 hover:bg-red-500/10"
            >
              Delete
            </button>
          ) : null}
        </div>
      ) : null}
    </Root>
  )
}
