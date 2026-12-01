import assert from "node:assert/strict"
import { test } from "node:test"
import { createStoryTextOverlay } from "./storyTextOverlay.ts"
import { serializeStoryTextOverlays } from "./storyOverlayPersistence.ts"

test("serializeStoryTextOverlays maps normalized composer fields", () => {
  const overlay = createStoryTextOverlay({
    text: "Hello",
    normalizedCenter: { x: 0.4, y: 0.6 },
    scale: 1.2,
    rotationRadians: 0.25,
    showsBackground: true,
    alignment: "leading",
  })
  overlay.id = "overlay-1"

  const rows = serializeStoryTextOverlays([overlay])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].id, "overlay-1")
  assert.equal(rows[0].text, "Hello")
  assert.equal(rows[0].x, 0.4)
  assert.equal(rows[0].y, 0.6)
  assert.equal(rows[0].scale, 1.2)
  assert.equal(rows[0].rotation, 0.25)
  assert.equal(rows[0].alignment, "leading")
  assert.equal(rows[0].background, true)
  assert.equal(rows[0].background_style, "black")
})

test("serializeStoryTextOverlays omits empty text", () => {
  const empty = createStoryTextOverlay({ text: "   " })
  const rows = serializeStoryTextOverlays([empty])
  assert.equal(rows.length, 0)
})