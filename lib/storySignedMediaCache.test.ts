import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"
import { resolveStoryStoragePath } from "./storyStoragePath.ts"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test("signed media cache keys by resolved storage path", () => {
  const pathKey = resolveStoryStoragePath({
    storage_path: "user/story.jpg",
    image_url: null,
  })
  assert.equal(pathKey, "user/story.jpg")
  const src = fs.readFileSync(
    path.join(__dirname, "storySignedMediaCache.ts"),
    "utf8"
  )
  assert.match(src, /storySignedMediaCacheKey/)
  assert.match(src, /resolveStoryStoragePath/)
  assert.match(src, /inflight/)
})
export {}