import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { psychologyScopeAccountPickerProps } from "./psychologyScopeAccountPickerProps.ts"

describe("psychologyScopeAccountPickerProps", () => {
  it("enables filter mode and always provides an iterable accounts array", () => {
    const props = psychologyScopeAccountPickerProps({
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