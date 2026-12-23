"use client"

import { memo, useEffect, useState } from "react"
import type { StoryInsights } from "@/lib/storyInsights"
import { fetchStoryInsights } from "@/lib/storyInsights"
import { supabase } from "@/lib/supabaseClient"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"

type StoryAnalyticsSheetProps = {
  open: boolean
  storyId: string
  onClose: () => void
}

function StoryAnalyticsSheet({ open, storyId, onClose }: StoryAnalyticsSheetProps) {
  const [loading, setLoading] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [insights, setInsights] = useState<StoryInsights | null>(null)

  useEffect(() => {
    if (!open || !storyId) return
    let cancelled = false
    setLoading(true)
    setUnavailable(false)
    setInsights(null)

    void fetchStoryInsights(supabase, storyId).then(({ insights: data, error }) => {
      if (cancelled) return
      setLoading(false)
      if (error || !data) {
        setUnavailable(true)
        return
      }
      setInsights(data)
    })

    return () => {
      cancelled = true
    }
  }, [open, storyId])

  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[10010] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Story analytics"
    >
      <button
        type="button"
        aria-label="Close analytics"
        className="absolute inset-0 cursor-default"
        onClick={onClose}
      />
      <div className="tt-pres-overlay-sheet relative z-[1] flex max-h-[min(85dvh,560px)] w-full max-w-md flex-col overflow-hidden rounded-t-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)] sm:rounded-[var(--tt-radius-xl)]">
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <h2 className="text-base font-semibold">Story insights</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-3 py-1 text-sm text-white/80 hover:bg-white/10"
          >
            Done
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {loading ? (
            <p className="text-sm text-white/70">Loading insights…</p>
          ) : unavailable ? (
            <p className="text-sm text-white/70">
              Analytics are not available for this story.
            </p>
          ) : insights ? (
            <>
              <MetricsRow insights={insights} />
              <ViewersList insights={insights} />
            </>
          ) : (
            <p className="text-sm text-white/70">No insights yet.</p>
          )}
        </div>
      </div>
    </div>
  )
}

function MetricsRow({ insights }: { insights: StoryInsights }) {
  return (
    <div className="mb-4 grid grid-cols-3 gap-2 text-center">
      {[
        { label: "Views", value: insights.viewCount },
        { label: "Likes", value: insights.likeCount },
        { label: "Replies", value: insights.replyCount },
      ].map((item) => (
        <div
          key={item.label}
          className="rounded-lg border border-white/10 bg-white/5 px-2 py-3"
        >
          <p className="text-lg font-semibold tabular-nums">{item.value}</p>
          <p className="text-xs text-white/65">{item.label}</p>
        </div>
      ))}
    </div>
  )
}

function ViewersList({ insights }: { insights: StoryInsights }) {
  if (insights.viewers.length === 0) {
    return <p className="text-sm text-white/65">No viewers yet.</p>
  }

  return (
    <ul className="space-y-2">
      {insights.viewers.map((viewer) => {
        const label =
          viewer.displayName?.trim() ||
          viewer.username?.trim() ||
          "Trader"
        return (
          <li
            key={viewer.id}
            className="flex items-center gap-2 rounded-lg px-1 py-1.5"
          >
            <ProfileAvatarImg
              src={viewer.avatarUrl}
              className="h-9 w-9 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{label}</p>
              <p className="text-xs text-white/55">
                {viewer.liked ? "Liked" : null}
                {viewer.liked && viewer.replied ? " · " : null}
                {viewer.replied ? "Replied" : null}
                {!viewer.liked && !viewer.replied ? "Viewed" : null}
              </p>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

export default memo(StoryAnalyticsSheet)