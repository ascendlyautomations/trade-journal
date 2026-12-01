import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { describe, it } from "node:test"
import { feedEngagementSurfaceForWeb } from "./feedEngagementPresentation.ts"

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..")

function read(rel: string): string {
  return fs.readFileSync(path.join(ROOT, rel), "utf8")
}

describe("feedEngagementSurfaceForWeb", () => {
  it("uses feed-v2 on web", () => {
    assert.equal(feedEngagementSurfaceForWeb(false), "feed-v2")
  })

  it("uses default in native iOS WebView", () => {
    assert.equal(feedEngagementSurfaceForWeb(true), "default")
  })
})

describe("Feed engagement wiring", () => {
  it("FeedPostActions passes surface when tradeV2", () => {
    const src = read("app/components/feed/FeedPostActions.tsx")
    assert.match(src, /surface=\{tradeV2 \? engagementSurface : "default"\}/)
  })

  it("PostInteractionsEngagement supports Lucide feed-v2 icons", () => {
    const src = read("app/components/PostInteractions.tsx")
    assert.match(src, /surface === "feed-v2"/)
    assert.match(src, /from "lucide-react"/)
  })

  it("feed page does not add a new engagement store", () => {
    const src = read("app/(app)/feed/page.tsx")
    assert.doesNotMatch(src, /EngagementStore/)
    assert.match(src, /likesByPost/)
  })
})