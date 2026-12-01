import assert from "node:assert/strict"
import { test } from "node:test"
import {
  storyViewerAllowsCrossAuthorNavigation,
  type StoryViewerEntryKind,
} from "./storyViewerPresentation.ts"

test("cross-author navigation only on feed carousel entry", () => {
  const restricted: StoryViewerEntryKind[] = [
    "profile",
    "dmReferencedStory",
    "storyArchive",
  ]
  for (const entry of restricted) {
    assert.equal(storyViewerAllowsCrossAuthorNavigation(entry), false)
  }
  assert.equal(storyViewerAllowsCrossAuthorNavigation("feedCarousel"), true)
})