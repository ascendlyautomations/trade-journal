import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { journalScopeRequiresCompletePagination } from "./journalScopeCompleteness.ts"

describe("journalScopeRequiresCompletePagination", () => {
  it("requires full pagination for all-time", () => {
    assert.equal(
      journalScopeRequiresCompletePagination({
        timeFilter: "all",
        customRangeStart: "",
        customRangeEnd: "",
      }),
      true
    )
  })

  it("does not require full pagination for selected trading day", () => {
    assert.equal(
      journalScopeRequiresCompletePagination({
        timeFilter: "30d",
        customRangeStart: "",
        customRangeEnd: "",
        selectedDate: "2025-06-01",
      }),
      false
    )
  })
})