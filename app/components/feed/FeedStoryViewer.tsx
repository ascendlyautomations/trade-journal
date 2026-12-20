"use client"

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import { isPhoneWebTouchTarget } from "@/lib/mobileWebTouch"
import ConfirmModal from "@/app/components/ui/ConfirmModal"
import { NAVBAR_HEIGHT_CLASS } from "@/app/components/ui/DetailModalShell"
import type { StoryBarProfile } from "./FeedStoriesBar"
import StoryFrame from "./StoryFrame"
import StoryReplyInput from "./StoryReplyInput"
import StoryAnalyticsSheet from "./StoryAnalyticsSheet"
import { optimizeStorageImageUrl } from "@/lib/optimizedStorageImage"
import type { StoryTextOverlay } from "@/lib/activeStories"
import { storyMediaIsVideo } from "@/lib/activeStories"
import { useStorySignedPlaybackUrl } from "@/lib/useStorySignedPlaybackUrl"
import {
  STORY_SLIDE_MS,
  storyViewerAllowsCrossAuthorNavigation,
  type StoryViewerEntryKind,
} from "@/lib/storyViewerPresentation"
import { EMPTY_LIKE_META } from "@/app/components/feed/FeedPostCard"
import {
  fetchStoryLikedByViewer,
  toggleStoryLike,
} from "@/lib/toggleStoryLike"
import { supabase } from "@/lib/supabaseClient"
import type { LikeMeta } from "@/lib/optimisticMutation"

type StorySlide = {
  id: string
  image_url: string
  created_at: string
  text_overlays?: StoryTextOverlay[] | null
}

type FeedStoryViewerProps = {
  entryKind?: StoryViewerEntryKind
  activeStoryUser: string
  users: StoryBarProfile[]
  storiesByUser: Record<string, StorySlide[]>
  currentStories: StorySlide[]
  currentStoryIndex: number
  currentStory: StorySlide
  currentUserId?: string | null
  canGoPrevSlide: boolean
  canGoNextSlide: boolean
  canGoPrevUser: boolean
  canGoNextUser: boolean
  onClose: () => void
  onPrevSlide: () => void
  onNextSlide: () => void
  onPrevUser: () => void
  onNextUser: () => void
  onStoryReplyError?: (message: string) => void
  /** Owner-only — deletes via Supabase and updates parent story state. */
  onDeleteStory?: (storyId: string) => Promise<boolean>
  /** Pause parent auto-advance while the visitor is composing a reply. */
  onAutoAdvancePausedChange?: (paused: boolean) => void
}

const SWIPE_THRESHOLD_PX = 48

function subscribePhoneWebMedia(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {}
  }
  const media = window.matchMedia("(max-width: 1023px)")
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

const STORY_FRAME_HEIGHT =
  "h-[calc(100dvh-var(--app-header-offset,4rem)-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-1rem)] max-h-[calc(100dvh-var(--app-header-offset,4rem)-env(safe-area-inset-top,0px)-env(safe-area-inset-bottom,0px)-1rem)] lg:h-[min(700px,calc(100dvh-var(--app-header-offset,4rem)-2rem))]"

function ChevronLeftIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden
    >
      <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function ChevronRightIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden
    >
      <path d="M9 18l6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

const userNavButtonClass =
  "flex shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3 py-2 text-sm font-medium text-white shadow-lg shadow-black/40 backdrop-blur-sm transition duration-200 hover:scale-[1.02] hover:border-white/30 hover:bg-white/15 active:scale-95 disabled:pointer-events-none disabled:opacity-30 lg:px-4 lg:py-2.5"

function NeighborStoryPreview({
  profile,
  coverUrl,
  onClick,
  side,
}: {
  profile: StoryBarProfile
  coverUrl: string | null
  onClick: () => void
  side: "prev" | "next"
}) {
  const username = profile.username?.trim() || "User"

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`View ${username}'s story`}
      className={`group relative hidden ${STORY_FRAME_HEIGHT} w-[100px] shrink-0 overflow-hidden rounded-xl border border-white/10 opacity-60 transition duration-300 hover:opacity-80 lg:block lg:w-[120px] ${
        side === "prev" ? "origin-right scale-[0.88]" : "origin-left scale-[0.88]"
      }`}
    >
      {coverUrl ? (
        <img
          src={coverUrl}
          alt=""
          className="h-full w-full object-cover brightness-75 transition group-hover:brightness-90"
          draggable={false}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-blue-900/40 to-emerald-900/40" />
      )}
      <div className="absolute inset-0 bg-black/35" />
      <p className="absolute bottom-3 left-0 right-0 truncate px-2 text-center text-[11px] font-medium text-white/90">
        {username}
      </p>
    </button>
  )
}

function StoryViewerOverflowMenu({
  onDelete,
  onAnalytics,
}: {
  onDelete: () => void
  onAnalytics?: () => void
}) {
  const [open, setOpen] = useState(false)

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Story options"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="rounded-full border border-white/10 bg-black/70 px-2.5 py-1 text-sm font-semibold text-white transition hover:border-white/25 hover:bg-black/90"
      >
        ···
      </button>
      {open ? (
        <>
          <button
            type="button"
            aria-label="Close story menu"
            className="fixed inset-0 z-[10004] cursor-default"
            onClick={() => setOpen(false)}
          />
          <div className="absolute right-0 top-full z-[10005] mt-1 min-w-[10rem] overflow-hidden rounded-lg border border-white/10 bg-[#1e293b] py-1 shadow-xl shadow-black/40">
            {onAnalytics ? (
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-sm text-white transition hover:bg-white/10"
                onClick={() => {
                  setOpen(false)
                  onAnalytics()
                }}
              >
                Story insights
              </button>
            ) : null}
            <button
              type="button"
              className="block w-full px-3 py-2 text-left text-sm text-red-300 transition hover:bg-white/10"
              onClick={() => {
                setOpen(false)
                onDelete()
              }}
            >
              Delete Story
            </button>
          </div>
        </>
      ) : null}
    </div>
  )
}

function FeedStoryViewer({
  entryKind = "feedCarousel",
  activeStoryUser,
  users,
  storiesByUser,
  currentStories,
  currentStoryIndex,
  currentStory,
  currentUserId,
  canGoPrevSlide,
  canGoNextSlide,
  canGoPrevUser,
  canGoNextUser,
  onClose,
  onPrevSlide,
  onNextSlide,
  onPrevUser,
  onNextUser,
  onStoryReplyError,
  onDeleteStory,
  onAutoAdvancePausedChange,
}: FeedStoryViewerProps) {
  const crossAuthor = storyViewerAllowsCrossAuthorNavigation(entryKind)
  const allowPrevUser = canGoPrevUser && crossAuthor
  const allowNextUser = canGoNextUser && crossAuthor

  const phoneWeb = useSyncExternalStore(
    subscribePhoneWebMedia,
    isPhoneWebTouchTarget,
    () => false
  )
  const touchStartX = useRef<number | null>(null)
  const touchStartY = useRef<number | null>(null)
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [analyticsOpen, setAnalyticsOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [slideProgress, setSlideProgress] = useState(0)
  const [replyComposing, setReplyComposing] = useState(false)
  const [storyLike, setStoryLike] = useState<LikeMeta>(EMPTY_LIKE_META)
  const [storyLikeBusy, setStoryLikeBusy] = useState(false)
  const storyLikeBusyRef = useRef(false)

  const activeProfile = useMemo(
    () => users.find((u) => u.id === activeStoryUser),
    [activeStoryUser, users]
  )

  const signedPlaybackUrl = useStorySignedPlaybackUrl(currentStory)

  const activeUserIndex = useMemo(
    () => users.findIndex((u) => u.id === activeStoryUser),
    [activeStoryUser, users]
  )

  const prevProfile = activeUserIndex > 0 ? users[activeUserIndex - 1] : null
  const nextProfile =
    activeUserIndex >= 0 && activeUserIndex < users.length - 1
      ? users[activeUserIndex + 1]
      : null

  const prevCoverUrl =
    prevProfile != null
      ? optimizeStorageImageUrl(
          storiesByUser[prevProfile.id]?.[0]?.image_url ?? null,
          "story"
        )
      : null
  const nextCoverUrl =
    nextProfile != null
      ? optimizeStorageImageUrl(
          storiesByUser[nextProfile.id]?.[0]?.image_url ?? null,
          "story"
        )
      : null

  const showStoryReply =
    currentUserId != null && currentUserId !== activeStoryUser

  const isOwner =
    currentUserId != null &&
    currentUserId === activeStoryUser &&
    onDeleteStory != null

  const slideCount = currentStories.length
  const slideDurationMs = storyMediaIsVideo(
    signedPlaybackUrl ?? currentStory.image_url
  )
    ? STORY_SLIDE_MS
    : STORY_SLIDE_MS

  useEffect(() => {
    onAutoAdvancePausedChange?.(replyComposing)
    return () => onAutoAdvancePausedChange?.(false)
  }, [onAutoAdvancePausedChange, replyComposing])

  useEffect(() => {
    if (!showStoryReply || !currentUserId || !currentStory?.id) {
      setStoryLike(EMPTY_LIKE_META)
      return
    }
    let cancelled = false
    void fetchStoryLikedByViewer(
      supabase,
      currentStory.id,
      currentUserId
    ).then((liked) => {
      if (!cancelled) {
        setStoryLike({ liked, count: liked ? 1 : 0 })
      }
    })
    return () => {
      cancelled = true
    }
  }, [currentStory?.id, currentUserId, showStoryReply])

  useEffect(() => {
    if (isOwner || replyComposing) {
      setSlideProgress(0)
      return
    }
    const started = performance.now()
    setSlideProgress(0)
  let frame = 0
    function tick(now: number) {
      const elapsed = now - started
      const next = Math.min(1, elapsed / slideDurationMs)
      setSlideProgress(next)
      if (next < 1) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [
    currentStory.id,
    currentStoryIndex,
    activeStoryUser,
    isOwner,
    replyComposing,
    slideDurationMs,
  ])

  const handleToggleStoryLike = useCallback(async () => {
    if (!currentUserId || !showStoryReply || storyLikeBusyRef.current) return
    storyLikeBusyRef.current = true
    setStoryLikeBusy(true)
    try {
      await toggleStoryLike(supabase, {
        storyId: currentStory.id,
        userId: currentUserId,
        ownerUserId: activeStoryUser,
        meta: storyLike,
        onMetaChange: setStoryLike,
      })
    } finally {
      storyLikeBusyRef.current = false
      setStoryLikeBusy(false)
    }
  }, [
    activeStoryUser,
    currentStory.id,
    currentUserId,
    showStoryReply,
    storyLike,
  ])

  async function handleConfirmDelete() {
    if (!onDeleteStory) return
    setDeleting(true)
    try {
      const ok = await onDeleteStory(currentStory.id)
      if (ok) {
        setDeleteConfirmOpen(false)
      }
    } finally {
      setDeleting(false)
    }
  }

  function handleTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null
    touchStartY.current = e.touches[0]?.clientY ?? null
  }

  function handleTouchEnd(e: React.TouchEvent) {
    const startX = touchStartX.current
    const startY = touchStartY.current
    touchStartX.current = null
    touchStartY.current = null

    if (startX == null || startY == null) return

    const endX = e.changedTouches[0]?.clientX ?? startX
    const endY = e.changedTouches[0]?.clientY ?? startY
    const deltaX = endX - startX
    const deltaY = endY - startY

    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return
    if (Math.abs(deltaY) > Math.abs(deltaX)) return

    if (deltaX < 0) {
      if (canGoNextSlide) onNextSlide()
      else if (allowNextUser) onNextUser()
    } else if (canGoPrevSlide) {
      onPrevSlide()
    } else if (allowPrevUser) {
      onPrevUser()
    }
  }

  if (!activeProfile) return null

  return (
    <>
      <div
        className={`tt-feed-v2-story-viewer fixed inset-x-0 bottom-0 ${NAVBAR_HEIGHT_CLASS} z-[9999] flex items-start justify-center bg-black/90 px-2 pt-4 pb-[max(1rem,var(--safe-area-bottom))] backdrop-blur-sm lg:px-6 lg:pt-5`}
        role="dialog"
        aria-modal="true"
        aria-label="Stories"
      >
        {crossAuthor ? (
          <button
            type="button"
            aria-label="Previous user's story"
            onClick={onPrevUser}
            disabled={!allowPrevUser}
            className={`absolute left-2 top-1/2 z-[10003] -translate-y-1/2 lg:left-4 ${userNavButtonClass}`}
          >
            <ChevronLeftIcon className="h-5 w-5" />
            <span className="hidden sm:inline">Previous</span>
          </button>
        ) : null}

        {crossAuthor ? (
          <button
            type="button"
            aria-label="Next user's story"
            onClick={onNextUser}
            disabled={!allowNextUser}
            className={`absolute right-2 top-1/2 z-[10003] -translate-y-1/2 lg:right-4 ${userNavButtonClass}`}
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRightIcon className="h-5 w-5" />
          </button>
        ) : null}

        <div className="flex max-w-[min(100vw,920px)] items-center justify-center gap-2 lg:gap-4">
          {crossAuthor && prevProfile ? (
            <NeighborStoryPreview
              profile={prevProfile}
              coverUrl={prevCoverUrl}
              onClick={onPrevUser}
              side="prev"
            />
          ) : (
            <div className="hidden w-[100px] shrink-0 lg:block lg:w-[120px]" aria-hidden />
          )}

          <StoryFrame
            key={`${activeStoryUser}-${currentStory.id}`}
            profile={activeProfile}
            imageUrl={signedPlaybackUrl ?? currentStory.image_url}
            textOverlays={currentStory.text_overlays}
            priority={phoneWeb}
            imageKey={currentStory.id}
            timestamp={currentStory.created_at}
            slideCount={slideCount}
            activeSlideIndex={currentStoryIndex}
            activeSlideProgress={isOwner ? null : slideProgress}
            isMediaActive
            hasFooter={showStoryReply}
            className={`relative ${STORY_FRAME_HEIGHT} w-full max-w-[min(100%,420px)] transition-opacity duration-300 sm:w-[min(400px,36vw)] sm:rounded-2xl sm:border sm:border-white/10 sm:shadow-2xl`}
            headerRight={
              <div className="flex items-center gap-2">
                {isOwner ? (
                  <StoryViewerOverflowMenu
                    onAnalytics={() => setAnalyticsOpen(true)}
                    onDelete={() => setDeleteConfirmOpen(true)}
                  />
                ) : null}
                <button
                  type="button"
                  aria-label="Close stories"
                  onClick={onClose}
                  className="rounded-full border border-white/10 bg-black/70 px-3 py-1 text-xs text-white transition hover:border-white/25 hover:bg-black/90"
                >
                  Esc
                </button>
              </div>
            }
            footer={
              showStoryReply && currentUserId ? (
                <StoryReplyInput
                  currentUserId={currentUserId}
                  storyOwnerId={activeStoryUser}
                  storyOwnerUsername={activeProfile.username}
                  story={{
                    id: currentStory.id,
                    image_url: currentStory.image_url,
                  }}
                  isStoryLiked={storyLike.liked}
                  isTogglingStoryLike={storyLikeBusy}
                  onToggleStoryLike={() => void handleToggleStoryLike()}
                  onComposingChange={setReplyComposing}
                  onError={onStoryReplyError}
                />
              ) : null
            }
          >
            <div
              className="absolute inset-0 z-[1]"
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
            >
              <button
                type="button"
                aria-label="Previous slide"
                onClick={() => {
                  if (canGoPrevSlide) onPrevSlide()
                  else if (allowPrevUser) onPrevUser()
                }}
                className="absolute inset-y-0 left-0 w-[30%] cursor-pointer"
              />
              <button
                type="button"
                aria-label="Next slide"
                onClick={() => {
                  if (canGoNextSlide) onNextSlide()
                  else if (allowNextUser) onNextUser()
                }}
                className="absolute inset-y-0 right-0 w-[30%] cursor-pointer"
              />
            </div>
          </StoryFrame>

          {crossAuthor && nextProfile ? (
            <NeighborStoryPreview
              profile={nextProfile}
              coverUrl={nextCoverUrl}
              onClick={onNextUser}
              side="next"
            />
          ) : (
            <div className="hidden w-[100px] shrink-0 lg:block lg:w-[120px]" aria-hidden />
          )}
        </div>
      </div>

      <StoryAnalyticsSheet
        open={analyticsOpen}
        storyId={currentStory.id}
        onClose={() => setAnalyticsOpen(false)}
      />

      <ConfirmModal
        open={deleteConfirmOpen}
        title="Delete this story?"
        description="This story will be removed for everyone. This can't be undone."
        confirmLabel="Delete"
        cancelLabel="Cancel"
        destructive
        loading={deleting}
        loadingLabel="Deleting…"
        onCancel={() => {
          if (!deleting) setDeleteConfirmOpen(false)
        }}
        onConfirm={handleConfirmDelete}
      />
    </>
  )
}

export default memo(FeedStoryViewer)
