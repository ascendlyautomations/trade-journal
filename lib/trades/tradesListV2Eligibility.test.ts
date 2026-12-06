import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  __resetBackendV2FlagsForTests,
  __setBackendV2FlagForTests,
} from "../backendV2/flags.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "../tradesPageFilters.ts"
import { tradesListV2Eligible } from "./tradesListV2Eligibility.ts"

describe("tradesListV2Eligible", () => {
  it("requires both tradesList and tradeJournalSummaryV2", () => {
    __resetBackendV2FlagsForTests()
    const base = {
      userId: "u1",
      isDemo: false,
      chartDrilldown: null,
      accountFilter: "all",
      selectedDate: "",
      advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
    }
    assert.equal(tradesListV2Eligible(base), false)
    __setBackendV2FlagForTests("tradesList", true)
    assert.equal(tradesListV2Eligible(base), false)
    __setBackendV2FlagForTests("tradeJournalSummaryV2", true)
    assert.equal(tradesListV2Eligible(base), true)
    __resetBackendV2FlagsForTests()
  })
})