import assert from "node:assert/strict"
import { test } from "node:test"
import {
  createEmptyStoryCanvasState,
  createStoryTextOverlay,
} from "./storyTextOverlay.ts"
import { storyEditorHasUnsavedDraft } from "./storyEditorDirty.ts"

test("storyEditorHasUnsavedDraft detects text overlays", () => {
  const canvas = createEmptyStoryCanvasState()
  canvas.textOverlays = [createStoryTextOverlay({ text: "Hi" })]
  assert.equal(storyEditorHasUnsavedDraft(canvas), true)
})

test("storyEditorHasUnsavedDraft ignores default canvas", () => {
  assert.equal(storyEditorHasUnsavedDraft(createEmptyStoryCanvasState()), false)
})