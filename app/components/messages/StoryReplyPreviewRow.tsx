"use client"

import { useEffect, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import {
  fetchStoryDmMediaAccess,
  resolveStoryPlaybackUrl,
} from "@/lib/storyMediaAccess"
import { storyMediaIsVideo } from "@/lib/activeStories"
import { Image, Play } from "lucide-react"
import { cn } from "@/app/components/ui/cn"

type Props = {
  storyId: string
  isMe: boolean
  contextLabel: string
  onOpenStory?: (storyId: string) => void
  onMediaLoad?: () => void
  /** `bubble` = 9:16 preview in thread; `compact` = legacy inset row */
  layout?: "compact" | "bubble"
}

export default function StoryReplyPreviewRow({
  storyId,
  isMe,
  contextLabel,
  onOpenStory,
  onMediaLoad,
  layout = "bubble",
}: Props) {
  const [playbackUrl, setPlaybackUrl] = useState<string | null>(null)
  const [allowed, setAllowed] = useState(false)
  const [checked, setChecked] = useState(false)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const access = await fetchStoryDmMediaAccess(supabase, storyId)
      if (cancelled) return
      setAllowed(access.allowed)
      if (access.allowed) {
        const url = await resolveStoryPlaybackUrl(supabase, access)
        if (!cancelled) {
          setPlaybackUrl(url)
          onMediaLoad?.()
        }
      }
      setChecked(true)
    })()
    return () => {
      cancelled = true
    }
  }, [onMediaLoad, storyId])

  const isBubble = layout === "bubble"

  if (!checked) {
    return (
      <div
        className={cn(
          isBubble
            ? "tt-messages-v2-story-preview px-2.5 py-2"
            : "flex items-center gap-2 border-b border-white/10 px-3 py-2"
        )}
      >
        <div
          className={cn(
            "shrink-0 rounded-md bg-white/10",
            isBubble ? "aspect-[9/16] w-[100px]" : "h-10 w-10"
          )}
        />
        <p className="min-w-0 text-xs font-medium text-[color:var(--tt-text-muted,#9ca3af)]">
          {contextLabel}
        </p>
      </div>
    )
  }

  if (!allowed) {
    if (isBubble) {
      return (
        <div className="px-3 py-2">
          <p className="text-[11px] font-medium text-[color:var(--tt-text-secondary)]">
            {contextLabel}
          </p>
          <p className="mt-0.5 text-xs text-[color:var(--tt-text-muted)]">
            Story unavailable
          </p>
        </div>
      )
    }
    return (
      <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
        <Image
          className="h-5 w-5 shrink-0 text-[color:var(--tt-text-muted)]"
          strokeWidth={2}
          aria-hidden
        />
        <p className="min-w-0 text-xs font-medium text-[color:var(--tt-text-muted)]">
          Story unavailable
        </p>
      </div>
    )
  }

  const isVideo = playbackUrl ? storyMediaIsVideo(playbackUrl) : false

  const thumb = playbackUrl ? (
    isVideo ? (
      <div
        className={cn(
          "relative shrink-0 overflow-hidden",
          isBubble ? "aspect-[9/16] w-[100px]" : "h-10 w-10 rounded-md"
        )}
      >
        <video
          src={playbackUrl}
          className={cn(
            "tt-messages-v2-story-thumb h-full w-full object-cover",
            !isBubble && "rounded-md"
          )}
          muted
          playsInline
          preload="metadata"
        />
        {isVideo ? (
          <span
            className="absolute bottom-1.5 right-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-black/55 text-white"
            aria-hidden
          >
            <Play className="h-3.5 w-3.5 fill-current" strokeWidth={0} />
          </span>
        ) : null}
      </div>
    ) : (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={playbackUrl}
        alt=""
        className={cn(
          "tt-messages-v2-story-thumb object-cover",
          isBubble ? "aspect-[9/16] w-[100px]" : "h-10 w-10 rounded-md"
        )}
        draggable={false}
        onLoad={onMediaLoad}
      />
    )
  ) : (
    <div
      className={cn(
        "shrink-0 rounded-md bg-white/10",
        isBubble ? "aspect-[9/16] w-[100px]" : "h-10 w-10"
      )}
    />
  )

  if (isBubble) {
    return (
      <button
        type="button"
        className="tt-messages-v2-story-preview group w-full px-2.5 py-2 text-left transition hover:brightness-[1.02]"
        onClick={(event) => {
          event.stopPropagation()
          if (allowed) onOpenStory?.(storyId)
        }}
      >
        <p className="mb-1.5 text-[11px] font-medium leading-snug text-[color:var(--tt-text-secondary)]">
          {contextLabel}
        </p>
        {thumb}
      </button>
    )
  }

  return (
    <button
      type="button"
      className="flex w-full items-center gap-2 border-b border-white/10 px-3 py-2 text-left transition hover:bg-white/5"
      onClick={(event) => {
        event.stopPropagation()
        if (allowed) onOpenStory?.(storyId)
      }}
    >
      {thumb}
      {isVideo ? (
        <Play
          className="h-4 w-4 shrink-0 fill-current text-gray-400"
          strokeWidth={0}
          aria-hidden
        />
      ) : null}
      <p className="min-w-0 flex-1 text-xs font-medium text-gray-400">
        {contextLabel}
      </p>
    </button>
  )
}