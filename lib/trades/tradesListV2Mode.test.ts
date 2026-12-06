import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  __resetBackendV2FlagsForTests,
  __setBackendV2FlagForTests,
} from "../backendV2/flags.ts"
import { DEFAULT_TRADES_PAGE_ADVANCED_FILTERS } from "../tradesPageFilters.ts"
import { resolveTradesListV2Mode } from "./tradesListV2Mode.ts"

describe("resolveTradesListV2Mode", () => {
  it("uses fetch_all for copy-group filters", () => {
    __setBackendV2FlagForTests("tradesList", true)
    __setBackendV2FlagForTests("tradeJournalSummaryV2", true)
    assert.equal(
      resolveTradesListV2Mode({
        userId: "u1",
        chartDrilldown: null,
        accountFilter: "copy_all",
        selectedDate: "",
        advancedFilters: DEFAULT_TRADES_PAGE_ADVANCED_FILTERS,
      }),
      "fetch_all"
    )
    __resetBackendV2FlagsForTests()
  })
})