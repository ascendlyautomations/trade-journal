import {
  storyViewerHasSeen,
  type ActiveStoryRow,
} from "@/lib/activeStories"

/** Unread ring when any active slide for the author is unseen (native `ActiveStorySemantics`). */
export function authorHasUnviewedStories(
  stories: ActiveStoryRow[] | null | undefined
): boolean {
  if (!stories?.length) return false
  return stories.some((story) => !storyViewerHasSeen(story))
}