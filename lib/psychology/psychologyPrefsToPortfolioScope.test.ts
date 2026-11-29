import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { psychologyPrefsToPortfolioScope } from "./psychologyPrefsToPortfolioScope"
import { copyGroupFilterValue } from "@/lib/tradeAccountSelection"

describe("psychologyPrefsToPortfolioScope", () => {
  it("maps daily filter to single-day custom preset", () => {
    const scope = psychologyPrefsToPortfolioScope(
      {
        timeFilter: "daily",
        accountFilter: "all",
        accountTypeFilter: "all",
        showPublicOnly: false,
        selectedDate: "2026-03-01",
      },
      { scopeLabel: "Mar 1" }
    )
    assert.ok(scope)
    assert.equal(scope?.preset, "custom")
    assert.equal(scope?.startDate, "2026-03-01")
    assert.equal(scope?.endDate, "2026-03-01")
  })

  it("requires copy group account ids for copygroup filter", () => {
    const without = psychologyPrefsToPortfolioScope({
      timeFilter: "30d",
      accountFilter: copyGroupFilterValue("grp-1"),
      accountTypeFilter: "all",
      showPublicOnly: false,
    })
    assert.equal(without, null)
    const withIds = psychologyPrefsToPortfolioScope(
      {
        timeFilter: "30d",
        accountFilter: copyGroupFilterValue("grp-1"),
        accountTypeFilter: "all",
        showPublicOnly: false,
      },
      { copyGroupAccountIds: ["a", "b"] }
    )
    assert.deepEqual(withIds?.accountIds, ["a", "b"])
    assert.equal(withIds?.dedupeCopyMetrics, true)
  })
})