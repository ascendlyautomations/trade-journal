"use client"

import type { StoryBarProfile } from "@/lib/activeStories"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"

type StoryAvatarRingProps = {
  profile: Pick<StoryBarProfile, "avatar_url">
  hasActiveStory: boolean
  /** Gradient unread ring when true; muted seen ring when false. */
  ringHighlighted?: boolean
  sizeClassName?: string
  imageClassName?: string
  /** Eager-load for above-the-fold profile header avatars. */
  priority?: boolean
  /** Fixed transform width to avoid duplicate avatar requests across sizes. */
  displaySizePx?: number
  /** Extra classes on the “add story” dashed idle ring (feed carousel compact). */
  addStoryRingClassName?: string
}

export default function StoryAvatarRing({
  profile,
  hasActiveStory,
  ringHighlighted = true,
  sizeClassName = "h-16 w-16",
  imageClassName = "h-full w-full",
  priority = false,
  displaySizePx,
  addStoryRingClassName = "",
}: StoryAvatarRingProps) {
  const avatar = (
    <ProfileAvatarImg
      src={profile.avatar_url}
      className={imageClassName}
      priority={priority}
      displaySizePx={displaySizePx}
    />
  )

  if (hasActiveStory) {
    if (ringHighlighted) {
      return (
        <div
          className={`tt-story-ring-unread ${sizeClassName} rounded-full bg-gradient-to-tr from-[#73c7fa] to-[#85eb96] p-[2.5px] shadow-[0_0_0_2px_rgba(125,211,252,0.2)]`}
        >
          <div className="h-full w-full overflow-hidden rounded-full bg-[color:var(--tt-canvas,#0f172a)] p-[1px]">
            {avatar}
          </div>
        </div>
      )
    }
    return (
      <div
        className={`tt-story-ring-seen ${sizeClassName} rounded-full p-[2px] ring-1 ring-[color:var(--tt-border,rgba(255,255,255,0.2))]`}
      >
        <div className="h-full w-full overflow-hidden rounded-full">{avatar}</div>
      </div>
    )
  }

  return (
    <div
      className={`${sizeClassName} overflow-hidden rounded-full ring-2 ring-dashed ring-[color:var(--tt-border,rgba(255,255,255,0.18))] ${addStoryRingClassName}`.trim()}
    >
      {avatar}
    </div>
  )
}
