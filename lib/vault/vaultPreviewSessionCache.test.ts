import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  clearVaultPreviewSessionCache,
  getVaultPreviewCache,
  setVaultPreviewCache,
  vaultPreviewCacheScope,
} from "./vaultPreviewSessionCache.ts"

describe("vaultPreviewSessionCache", () => {
  it("isolates previews per viewer user", () => {
    vaultPreviewCacheScope("user-a")
    setVaultPreviewCache(
      "trade:1",
      { status: "ready", presentationKind: "trade", headline: "T", subline: "", imageUrl: null, authorLabel: null, pnl: null, direction: null, rrLabel: null, linkedBadges: [], showPlayOverlay: false },
      "user-a"
    )
    assert.ok(getVaultPreviewCache("trade:1", "user-a"))
    assert.equal(getVaultPreviewCache("trade:1", "user-b"), undefined)
    vaultPreviewCacheScope("user-b")
    assert.equal(getVaultPreviewCache("trade:1", "user-b"), undefined)
    clearVaultPreviewSessionCache()
  })
})