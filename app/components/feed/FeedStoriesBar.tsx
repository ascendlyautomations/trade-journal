"use client"

import type { ChangeEvent } from "react"
import { memo, useMemo } from "react"
import type { ActiveStoryRow, StoryBarProfile } from "@/lib/activeStories"
import { authorHasUnviewedStories } from "@/lib/storyAuthorRingState"
import StoryAvatarRing from "./StoryAvatarRing"
import StoryPlusBadge from "./StoryPlusBadge"

export type { StoryBarProfile }

type FeedStoriesBarProps = {
  currentUser: StoryBarProfile | null
  currentUserHasStory: boolean
  users: StoryBarProfile[]
  storiesByUser: Record<string, ActiveStoryRow[]>
  onStoryUpload: (e: ChangeEvent<HTMLInputElement>) => void
  onOpenStory: (userId: string) => void
}

function openStoryUpload() {
  document.getElementById("storyUploadInput")?.click()
}

function MyStoryItem({
  profile,
  hasActiveStory,
  ringHighlighted,
  onOpenStory,
}: {
  profile: StoryBarProfile
  hasActiveStory: boolean
  ringHighlighted: boolean
  onOpenStory: (userId: string) => void
}) {
  function handleAvatarClick() {
    if (hasActiveStory) {
      onOpenStory(profile.id)
      return
    }
    openStoryUpload()
  }

  return (
    <div className="flex shrink-0 flex-col items-center text-left">
      <div className="relative">
        <button
          type="button"
          onClick={handleAvatarClick}
          className="cursor-pointer rounded-full outline-none transition hover:opacity-90 focus-visible:ring-2 focus-visible:ring-emerald-400/60"
          aria-label={hasActiveStory ? "View your story" : "Add story"}
        >
          <StoryAvatarRing
            profile={profile}
            hasActiveStory={hasActiveStory}
            ringHighlighted={ringHighlighted}
            sizeClassName="h-16 w-16 max-md:h-[68px] max-md:w-[68px]"
          />
        </button>
        <StoryPlusBadge onClick={openStoryUpload} />
      </div>
      <p className="tt-feed-v2-story-label mt-1 max-w-[4.5rem] truncate text-center max-md:max-w-[72px]">
        {hasActiveStory
          ? profile.username?.trim() || "Your story"
          : "Add Story"}
      </p>
    </div>
  )
}

function FeedStoriesBar({
  currentUser,
  currentUserHasStory,
  users,
  storiesByUser,
  onStoryUpload,
  onOpenStory,
}: FeedStoriesBarProps) {
  const otherUsers = useMemo(
    () =>
      currentUser
        ? users.filter((u) => u.id !== currentUser.id)
        : users,
    [currentUser, users]
  )

  return (
    <>
      <input
        id="storyUploadInput"
        type="file"
        accept="image/*,video/mp4,video/quicktime,.mp4,.mov"
        className="hidden"
        onChange={(e) => void onStoryUpload(e)}
      />
      <div className="tt-feed-v2-stories-row tt-mobile-web-hscroll mb-4 max-md:mb-2 max-md:px-1">
        {currentUser ? (
          <MyStoryItem
            profile={currentUser}
            hasActiveStory={currentUserHasStory}
            ringHighlighted={authorHasUnviewedStories(
              storiesByUser[currentUser.id]
            )}
            onOpenStory={onOpenStory}
          />
        ) : null}

        {otherUsers.map((u) => (
          <button
            key={u.id}
            type="button"
            onClick={() => onOpenStory(u.id)}
            className="flex shrink-0 cursor-pointer flex-col items-center text-left"
          >
            <StoryAvatarRing
              profile={u}
              hasActiveStory
              ringHighlighted={authorHasUnviewedStories(storiesByUser[u.id])}
              sizeClassName="h-16 w-16 max-md:h-[68px] max-md:w-[68px]"
            />
            <p className="tt-feed-v2-story-label mt-1 max-w-[4.5rem] truncate text-center max-md:max-w-[72px]">
              {u.username?.trim() || "User"}
            </p>
          </button>
        ))}

        {otherUsers.length === 0 ? (
          <div className="min-w-0 flex-1 px-2 py-1">
            <p className="text-sm font-medium text-[color:var(--tt-text)]">
              No Stories Yet
            </p>
            <p className="mt-0.5 text-xs text-[color:var(--tt-text-muted)]">
              Stories from traders you follow will appear here.
            </p>
          </div>
        ) : null}
      </div>
    </>
  )
}

export default memo(FeedStoriesBar)
