import { describe, it } from "node:test"
import assert from "node:assert/strict"

import {
  bumpPrivateMediaViewerGeneration,
  clearAllPrivateMediaSignedCache,
  getPrivateMediaViewerGeneration,
  readPrivateMediaSignedCache,
  writePrivateMediaSignedCache,
} from "./privateMediaSignedCache.ts"

describe("privateMediaSignedCache account isolation", () => {
  it("clears cached signed URLs on generation bump (logout / account switch)", () => {
    const gen = getPrivateMediaViewerGeneration()
    writePrivateMediaSignedCache(
      "dm-attachments",
      "conv/user/file/media.jpg",
      "user-a",
      "https://example.com/signed-a",
      900,
      gen
    )
    assert.equal(
      readPrivateMediaSignedCache(
        "dm-attachments",
        "conv/user/file/media.jpg",
        "user-a",
        gen
      ),
      "https://example.com/signed-a"
    )

    clearAllPrivateMediaSignedCache()
    const genAfter = getPrivateMediaViewerGeneration()
    assert.ok(genAfter > gen)
    assert.equal(
      readPrivateMediaSignedCache(
        "dm-attachments",
        "conv/user/file/media.jpg",
        "user-a",
        genAfter
      ),
      null
    )
  })

  it("does not serve user A cache entries under user B after switch", () => {
    bumpPrivateMediaViewerGeneration()
    const gen = getPrivateMediaViewerGeneration()
    writePrivateMediaSignedCache(
      "dm-attachments",
      "same/path.jpg",
      "user-a",
      "https://example.com/a",
      900,
      gen
    )
    assert.equal(
      readPrivateMediaSignedCache("dm-attachments", "same/path.jpg", "user-b", gen),
      null
    )
    bumpPrivateMediaViewerGeneration()
    const gen2 = getPrivateMediaViewerGeneration()
    assert.equal(
      readPrivateMediaSignedCache("dm-attachments", "same/path.jpg", "user-a", gen2),
      null
    )
  })
})