import assert from "node:assert/strict"
import { test } from "node:test"
import {
  storyViewerAllowsCrossAuthorNavigation,
  storyViewerRetainsExpiredStories,
  storyViewerProfileAuthorId,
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

test("dm and archive entries retain expired stories in sequence", () => {
  assert.equal(storyViewerRetainsExpiredStories("dmReferencedStory"), true)
  assert.equal(storyViewerRetainsExpiredStories("storyArchive"), true)
  assert.equal(storyViewerRetainsExpiredStories("feedCarousel"), false)
})

test("profile entry pins author id", () => {
  assert.equal(storyViewerProfileAuthorId("profile", "abc"), "abc")
  assert.equal(storyViewerProfileAuthorId("feedCarousel", "abc"), null)
})