import assert from "node:assert/strict"
import { test } from "node:test"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
const __dirname = path.dirname(fileURLToPath(import.meta.url))

test("bounded author fetch constant matches iOS profile/DM scope", () => {
  const src = fs.readFileSync(path.join(__dirname, "activeStories.ts"), "utf8")
  assert.match(src, /STORY_BOUNDED_AUTHOR_FETCH_MAX = 12/)
})

test("fetchActiveStoriesForUserIds uses bounded path for small author lists", () => {
  const src = fs.readFileSync(
    path.join(__dirname, "activeStories.ts"),
    "utf8"
  )
  assert.match(src, /fetchActiveStoriesBoundedForAuthors/)
  assert.match(src, /preferFollowingCatalog/)
})

test("useActiveStories forwards preferFollowingCatalog", () => {
  const src = fs.readFileSync(
    path.join(__dirname, "useActiveStories.ts"),
    "utf8"
  )
  assert.match(src, /preferFollowingCatalog/)
})
export {}