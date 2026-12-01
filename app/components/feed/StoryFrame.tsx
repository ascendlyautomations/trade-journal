"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import type { StoryBarProfile } from "./FeedStoriesBar"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import StorageImage from "@/app/components/ui/StorageImage"
import { formatSocialTimestamp } from "@/lib/formatRelativeTime"
import {
  storyMediaIsVideo,
  type StoryTextOverlay,
} from "@/lib/activeStories"
import { profilePath } from "@/lib/profileRoutes"
import StorySlideProgressStrip from "./StorySlideProgressStrip"
import StoryVideoMedia from "./StoryVideoMedia"

export function storyTimeAgo(iso: string): string {
  return formatSocialTimestamp(iso)
}

type StoryFrameProps = {
  profile: StoryBarProfile
  imageUrl: string
  /** ISO timestamp shown in header; defaults to now (preview). */
  timestamp?: string
  className?: string
  imageKey?: string
  headerRight?: ReactNode
  footer?: ReactNode
  /** When true, reserve space at the bottom for footer content (e.g. story reply input). */
  hasFooter?: boolean
  /** Load the visible slide immediately. Off by default so desktop stays lazy. */
  priority?: boolean
  textOverlays?: StoryTextOverlay[] | null
  slideCount?: number
  activeSlideIndex?: number
  activeSlideProgress?: number | null
  isMediaActive?: boolean
  children?: ReactNode
}

export default function StoryFrame({
  profile,
  imageUrl,
  timestamp,
  className = "",
  imageKey,
  headerRight,
  footer,
  hasFooter = Boolean(footer),
  priority = false,
  textOverlays = null,
  slideCount = 1,
  activeSlideIndex = 0,
  activeSlideProgress = null,
  isMediaActive = true,
  children,
}: StoryFrameProps) {
  const username = profile.username?.trim() || "User"
  const storyAge = storyTimeAgo(timestamp ?? new Date().toISOString())
  const profileHref = profilePath({
    id: profile.id,
    username: profile.username,
  })
  const isVideo = storyMediaIsVideo(imageUrl)

  return (
    <div
      className={`relative flex flex-col overflow-hidden bg-[#0f172a] ${className}`}
    >
      <div className="absolute inset-x-0 top-0 z-[4] space-y-2 bg-gradient-to-b from-black/80 via-black/45 to-transparent px-3 pb-3 pt-3">
        <StorySlideProgressStrip
          slideCount={slideCount}
          activeIndex={activeSlideIndex}
          activeSegmentProgress={activeSlideProgress}
        />
        <div className="flex items-center gap-2.5 pr-20">
          <Link
            href={profileHref}
            className="flex min-w-0 items-center gap-2.5 outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50"
            onClick={(e) => e.stopPropagation()}
          >
            <ProfileAvatarImg
              src={profile.avatar_url}
              className="h-8 w-8 shrink-0 ring-2 ring-emerald-400/40"
            />
            <p className="min-w-0 truncate text-sm font-medium text-white drop-shadow">
              <span>{username}</span>
              {storyAge ? (
                <span className="font-normal text-white/70"> • {storyAge}</span>
              ) : null}
            </p>
          </Link>
        </div>
      </div>

      {headerRight ? (
        <div className="absolute right-3 top-3 z-[5]">{headerRight}</div>
      ) : null}

      <div
        className={`absolute inset-0 z-0 flex items-center justify-center pt-[4.5rem] ${
          hasFooter ? "pb-[4.75rem]" : ""
        }`}
      >
        {isVideo ? (
          <StoryVideoMedia
            mediaKey={imageKey ?? imageUrl}
            src={imageUrl}
            isActive={isMediaActive}
            className="block max-h-full max-w-full object-contain"
          />
        ) : (
          <StorageImage
            key={imageKey ?? imageUrl}
            src={imageUrl}
            originalSrc={imageUrl}
            preset="story"
            alt=""
            priority={priority}
            className="block max-h-full max-w-full animate-[storyFadeIn_0.28s_ease-out] object-contain"
            draggable={false}
          />
        )}
        {textOverlays?.map((overlay, index) => {
          const text = overlay.text?.trim()
          if (!text) return null
          const red = Math.round((overlay.red ?? 1) * 255)
          const green = Math.round((overlay.green ?? 1) * 255)
          const blue = Math.round((overlay.blue ?? 1) * 255)
          const alpha = overlay.alpha ?? 1
          return (
            <p
              key={overlay.id ?? `${index}-${text}`}
              className="pointer-events-none absolute z-[2] max-w-[80%] text-center text-sm font-semibold"
              style={{
                left: `${(overlay.x ?? 0.5) * 100}%`,
                top: `${(overlay.y ?? 0.5) * 100}%`,
                transform: `translate(-50%, -50%) scale(${overlay.scale ?? 1}) rotate(${overlay.rotation ?? 0}rad)`,
                color: `rgba(${red}, ${green}, ${blue}, ${alpha})`,
                background: overlay.background ? "rgba(0,0,0,0.45)" : undefined,
              }}
            >
              {text}
            </p>
          )
        })}
      </div>

      {footer ? (
        <div className="absolute bottom-0 left-0 right-0 z-[3]">{footer}</div>
      ) : null}

      {children}
    </div>
  )
}
