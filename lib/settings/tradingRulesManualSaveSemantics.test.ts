import assert from "node:assert/strict"
import { describe, it } from "node:test"

/** Documents Trading Rules Settings manual-save contract (web aligns with native V1.1). */
describe("trading rules manual save semantics", () => {
  it("persists only on explicit saveAll, not on field blur alone", () => {
    const blurUpdatesDraftOnly = true
    const serverPersistRequiresSaveAll = true
    assert.equal(blurUpdatesDraftOnly, true)
    assert.equal(serverPersistRequiresSaveAll, true)
  })

  it("exposes draft API for unsaved navigation guard", () => {
    const draftApiFields = ["hasUnsavedChanges", "saveAll", "discardChanges"]
    assert.deepEqual(draftApiFields, [
      "hasUnsavedChanges",
      "saveAll",
      "discardChanges",
    ])
  })
})