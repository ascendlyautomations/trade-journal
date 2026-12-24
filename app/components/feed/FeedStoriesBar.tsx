"use client"

import type { ChangeEvent } from "react"
import { memo, useMemo } from "react"
import type { ActiveStoryRow, StoryBarProfile } from "@/lib/activeStories"
import { authorHasUnviewedStories } from "@/lib/storyAuthorRingState"
import StoryAvatarRing from "./StoryAvatarRing"
import StoryPlusBadge from "./StoryPlusBadge"

export type { StoryBarProfile }

const FEED_STORY_AVATAR_CLASS = "tt-feed-v2-story-avatar"
const FEED_STORY_DISPLAY_PX = 48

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
            sizeClassName={FEED_STORY_AVATAR_CLASS}
            displaySizePx={FEED_STORY_DISPLAY_PX}
            addStoryRingClassName={
              hasActiveStory ? "" : "tt-feed-v2-story-avatar-idle"
            }
          />
        </button>
        <StoryPlusBadge
          onClick={openStoryUpload}
          className="tt-feed-v2-story-plus-badge"
        />
      </div>
      <p className="tt-feed-v2-story-label max-lg:max-w-[52px]">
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
      <div className="tt-feed-v2-stories-row tt-mobile-web-hscroll max-lg:px-1">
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
              sizeClassName={FEED_STORY_AVATAR_CLASS}
              displaySizePx={FEED_STORY_DISPLAY_PX}
            />
            <p className="tt-feed-v2-story-label max-lg:max-w-[52px]">
              {u.username?.trim() || "User"}
            </p>
          </button>
        ))}

        {otherUsers.length === 0 ? (
          <div className="tt-feed-v2-stories-empty">
            <div className="tt-feed-v2-stories-empty-copy">
              <p>No Stories Yet</p>
              <p>Stories from traders you follow will appear here.</p>
            </div>
          </div>
        ) : null}
      </div>
    </>
  )
}

export default memo(FeedStoriesBar)