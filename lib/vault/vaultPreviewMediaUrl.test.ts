import { describe, it, before, after } from "node:test"
import assert from "node:assert/strict"
import {
  achievementImagePublicUrl,
  profilePostPublicUrl,
  reelThumbnailPublicUrl,
  tradeScreenshotPublicUrl,
} from "../storagePublicUrl.ts"

const ORIGINAL_SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL

/** Mirrors `vaultTradePreviewImageUrl` field precedence. */
function vaultTradeImageFromRow(row: {
  image_url?: string | null
  screenshot_url?: string | null
}): string | null {
  const raw = row.image_url ?? row.screenshot_url ?? null
  return tradeScreenshotPublicUrl(raw)
}

describe("vault preview media URL resolution", () => {
  before(() => {
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co"
  })
  after(() => {
    if (ORIGINAL_SUPABASE_URL === undefined) {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL
    } else {
      process.env.NEXT_PUBLIC_SUPABASE_URL = ORIGINAL_SUPABASE_URL
    }
  })

  it("resolves trade screenshot storage paths", () => {
    const url = vaultTradeImageFromRow({ image_url: "user/trade-screenshot.jpg" })
    assert.equal(
      url,
      "https://example.supabase.co/storage/v1/object/public/screenshots/user/trade-screenshot.jpg"
    )
  })

  it("resolves profile post images from profile_posts bucket", () => {
    const url = profilePostPublicUrl("user/wall.jpg")
    assert.match(String(url), /profile_posts\/user\/wall\.jpg$/)
  })

  it("resolves reel thumbnails from reels bucket", () => {
    const url = reelThumbnailPublicUrl("user/thumb.jpg")
    assert.match(String(url), /reels\/user\/thumb\.jpg$/)
  })

  it("resolves achievement certificate images", () => {
    const url = achievementImagePublicUrl("certs/ach.png")
    assert.match(String(url), /screenshots\/certs\/ach\.png$/)
  })
})