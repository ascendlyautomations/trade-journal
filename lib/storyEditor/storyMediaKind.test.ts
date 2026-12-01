import assert from "node:assert/strict"
import { test } from "node:test"
import { isStoryVideoFile } from "./storyMediaKind.ts"

test("isStoryVideoFile detects mp4 mime", () => {
  const file = new File([new Uint8Array([1])], "clip.mp4", {
    type: "video/mp4",
  })
  assert.equal(isStoryVideoFile(file), true)
})

test("isStoryVideoFile treats jpeg as image", () => {
  const file = new File([new Uint8Array([1])], "photo.jpg", {
    type: "image/jpeg",
  })
  assert.equal(isStoryVideoFile(file), false)
})