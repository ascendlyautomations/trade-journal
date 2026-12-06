"use client"

import { useEffect, useMemo, useState } from "react"
import dynamic from "next/dynamic"
import { supabase } from "@/lib/supabaseClient"
import { loadDmReferencedStory } from "@/lib/stories/dmReferencedStoryLoad"
import { recordStoryView } from "@/lib/activeStories"
import type { StoryBarProfile } from "@/app/components/feed/FeedStoriesBar"
import type { ActiveStoryRow } from "@/lib/activeStories"

const FeedStoryViewer = dynamic(
  () => import("@/app/components/feed/FeedStoryViewer"),
  { ssr: false }
)

type Props = {
  storyId: string
  currentUserId?: string | null
  onClose: () => void
  onUnavailable?: (message: string) => void
}

export default function DmReferencedStoryViewer({
  storyId,
  currentUserId,
  onClose,
  onUnavailable,
}: Props) {
  const [loading, setLoading] = useState(true)
  const [story, setStory] = useState<{
    row: ActiveStoryRow
    authorId: string
    author?: StoryBarProfile | null
  } | null>(null)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    void (async () => {
      const loaded = await loadDmReferencedStory(supabase, storyId)
      if (cancelled) return
      if (!loaded.ok) {
        onUnavailable?.("This story is no longer available.")
        onClose()
        return
      }
      const { data: profile } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .eq("id", loaded.authorId)
        .maybeSingle()
      if (cancelled) return
      setStory({
        row: loaded.story,
        authorId: loaded.authorId,
        author: profile
          ? {
              id: String(profile.id),
              username: profile.username,
              avatar_url: profile.avatar_url,
            }
          : { id: loaded.authorId },
      })
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [onClose, onUnavailable, storyId])

  const slides = useMemo(
    () => (story?.row ? [story.row] : []),
    [story?.row]
  )

  useEffect(() => {
    if (!story?.row?.id || !currentUserId) return
    if (String(story.authorId) === String(currentUserId)) return
    void recordStoryView(supabase, story.row.id)
  }, [currentUserId, story?.authorId, story?.row?.id])

  if (loading || !story?.row) return null

  const users: StoryBarProfile[] = story.author
    ? [story.author]
    : [{ id: story.authorId }]

  return (
    <FeedStoryViewer
      entryKind="dmReferencedStory"
      activeStoryUser={story.authorId}
      users={users}
      storiesByUser={{ [story.authorId]: slides }}
      currentStories={slides}
      currentStoryIndex={0}
      currentStory={slides[0]!}
      currentUserId={currentUserId}
      canGoPrevSlide={false}
      canGoNextSlide={false}
      canGoPrevUser={false}
      canGoNextUser={false}
      onClose={onClose}
      onPrevSlide={() => {}}
      onNextSlide={() => {}}
      onPrevUser={() => {}}
      onNextUser={() => {}}
    />
  )
}