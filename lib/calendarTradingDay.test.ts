import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { getTradingDayKey } from "./formatDate.ts"

describe("calendar trading day boundaries", () => {
  it("rolls Sunday evening futures session forward", () => {
    assert.equal(
      getTradingDayKey("2026-09-07T22:30:00.000Z"),
      "2026-09-08"
    )
  })

  it("keeps session before 6pm on same civil day", () => {
    assert.equal(
      getTradingDayKey("2026-09-08T21:59:00.000Z"),
      "2026-09-08"
    )
  })

  it("rolls month boundary at 6pm Eastern", () => {
    assert.equal(
      getTradingDayKey("2026-01-31T23:30:00.000Z"),
      "2026-02-01"
    )
  })
})