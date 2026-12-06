import { describe, it } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

describe("S2-001 feed v2 → v1 fallback safety", () => {
  it("clears cursor and posts when rotating rank falls back to v1", () => {
    const pagePath = path.join(__dirname, "../../app/(app)/feed/page.tsx")
    const src = fs.readFileSync(pagePath, "utf8")
    assert.match(src, /result\.rotatingRankFallback/)
    assert.match(src, /markFeedRotatingV1Fallback/)
    const idx = src.indexOf("if (result.rotatingRankFallback)")
    assert.ok(idx > 0)
    const block = src.slice(idx, idx + 400)
    assert.match(block, /feedV2CursorRef\.current = null/)
    assert.match(block, /postsRef\.current = \[\]/)
    assert.match(block, /setPosts\(\[\]\)/)
  })

  it("loadFeedBootstrapForUser resets rank session on v2 failure", () => {
    const repoPath = path.join(__dirname, "feedBootstrapRepository.ts")
    const src = fs.readFileSync(repoPath, "utf8")
    assert.match(
      src,
      /rotatingRankFallback = true[\s\S]*cursor: null/
    )
  })
})
export {}