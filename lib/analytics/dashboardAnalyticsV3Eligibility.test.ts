import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  __resetBackendV2FlagsForTests,
  __setBackendV2FlagForTests,
} from "../backendV2/flags.ts"
import {
  calendarAnalyticsV2Eligible,
  dashboardAnalyticsV3Eligible,
} from "./dashboardAnalyticsV3Eligibility.ts"

describe("dashboardAnalyticsV3Eligible", () => {
  it("requires flag ON", () => {
    __resetBackendV2FlagsForTests()
    assert.equal(
      dashboardAnalyticsV3Eligible({
        userId: "u1",
        accountFilter: "all",
        accountTypeFilter: "all",
        timeFilter: "30d",
        selectedDate: "",
        customRangeStart: "",
        customRangeEnd: "",
        showPublicOnly: false,
      }),
      false
    )
    __setBackendV2FlagForTests("dashboardAnalyticsV3", true)
    assert.equal(
      dashboardAnalyticsV3Eligible({
        userId: "u1",
        accountFilter: "all",
        accountTypeFilter: "all",
        timeFilter: "30d",
        selectedDate: "",
        customRangeStart: "",
        customRangeEnd: "",
        showPublicOnly: false,
      }),
      true
    )
    __resetBackendV2FlagsForTests()
  })

  it("allows copy-trading filters when flag ON", () => {
    __setBackendV2FlagForTests("dashboardAnalyticsV3", true)
    assert.equal(
      dashboardAnalyticsV3Eligible({
        userId: "u1",
        accountFilter: "copy_all",
        accountTypeFilter: "all",
        timeFilter: "30d",
        selectedDate: "",
        customRangeStart: "",
        customRangeEnd: "",
        showPublicOnly: false,
      }),
      true
    )
    __resetBackendV2FlagsForTests()
  })
})

describe("calendarAnalyticsV2Eligible", () => {
  it("allows copy-trading account filters", () => {
    __setBackendV2FlagForTests("calendarAnalyticsV2", true)
    assert.equal(
      calendarAnalyticsV2Eligible({
        userId: "u1",
        accountFilter: "copy:group-1",
      }),
      true
    )
    __resetBackendV2FlagsForTests()
  })
})