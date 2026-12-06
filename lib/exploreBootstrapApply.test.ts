import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

test("explore bootstrap applier mirrors iOS ExploreBootstrapApplier fields", () => {
  const src = fs.readFileSync(
    path.join(__dirname, "exploreBootstrapApply.ts"),
    "utf8"
  )
  assert.match(src, /activity_meta/)
  assert.match(src, /exploreTradersNextCursor/)
  assert.match(src, /bootstrapRooms/)
  assert.match(src, /applyExploreBootstrapTraderPage/)
})

test("explore page uses bootstrap pagination cursor", () => {
  const src = fs.readFileSync(
    path.join(__dirname, "../app/explore/page.tsx"),
    "utf8"
  )
  assert.match(src, /applyExploreBootstrapV1/)
  assert.match(src, /exploreTraderOffsetFromCursor/)
  assert.match(src, /seedRooms={bootstrapSuggestedRooms}/)
})
export {}