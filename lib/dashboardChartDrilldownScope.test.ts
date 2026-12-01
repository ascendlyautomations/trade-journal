import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  currentTradesChartDrilldownScope,
  dashboardChartDrilldownScopeMatches,
} from "./dashboardChartDrilldownScope.ts"

describe("dashboardChartDrilldownScope", () => {
  it("detects scope drift from drilldown seed", () => {
    const seed = {
      scope: {
        accountFilter: "all",
        accountTypeFilter: "all",
        timeframe: "90d",
        selectedDate: "",
        customRangeStart: "",
        customRangeEnd: "",
        showPublicOnly: false,
      },
      bucketLabel: "Mon",
      futuresWeekdayCalendar: 2,
    }
    const current = currentTradesChartDrilldownScope({
      accountFilter: "acct-1",
      accountTypeFilter: "all",
      timeframe: "90d",
      selectedDate: "",
      customRangeStart: "",
      customRangeEnd: "",
      showPublicOnly: false,
    })
    assert.equal(dashboardChartDrilldownScopeMatches(seed, current), false)
  })
})