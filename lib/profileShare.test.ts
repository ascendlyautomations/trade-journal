import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { buildPublicProfileUrl } from "./profileShare.ts"

describe("buildPublicProfileUrl", () => {
  it("prefers username path", () => {
    const url = buildPublicProfileUrl(
      { id: "uuid", username: "trader1" },
      "https://example.com"
    )
    assert.equal(url, "https://example.com/profile/trader1")
  })

  it("falls back to id", () => {
    const url = buildPublicProfileUrl(
      { id: "uuid-abc" },
      "https://example.com"
    )
    assert.equal(url, "https://example.com/profile/uuid-abc")
  })
})