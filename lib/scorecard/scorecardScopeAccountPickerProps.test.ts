import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { scorecardScopeAccountPickerProps } from "./scorecardScopeAccountPickerProps.ts"

describe("scorecardScopeAccountPickerProps", () => {
  it("enables filter mode and always provides an iterable accounts array", () => {
    const props = scorecardScopeAccountPickerProps({
      accountFilter: "all",
      onAccountFilterChange: () => {},
      filterOptions: [{ value: "all", label: "All Accounts" }],
    })
    assert.ok(Array.isArray(props.accounts))
    assert.equal(props.onFilterChange != null, true)
    assert.equal(props.filterValue, "all")
    assert.deepEqual(props.filterOptions, [{ value: "all", label: "All Accounts" }])
    assert.equal(props.filterLayout, "v2")
  })
})