/** Default auto-advance for image stories (matches feed + profile viewers). */
export const STORY_SLIDE_MS = 7000

export type StoryViewerEntryKind =
  | "feedCarousel"
  | "profile"
  | "dmReferencedStory"
  | "storyArchive"

export function storyViewerAllowsCrossAuthorNavigation(
  entry: StoryViewerEntryKind
): boolean {
  return entry === "feedCarousel"
}

export function storyViewerRetainsExpiredStories(
  entry: StoryViewerEntryKind
): boolean {
  return entry === "storyArchive" || entry === "dmReferencedStory"
}

export function storyViewerProfileAuthorId(
  entry: StoryViewerEntryKind,
  authorUserId?: string | null
): string | null {
  if (entry !== "profile" || !authorUserId) return null
  return String(authorUserId)
}