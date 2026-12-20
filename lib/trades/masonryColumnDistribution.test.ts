import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { distributeMasonryIndices } from "./masonryColumnDistribution.ts"

describe("distributeMasonryIndices", () => {
  it("uses one column when columnCount is 1", () => {
    const cols = distributeMasonryIndices(4, 1, [100, 200, 150, 120], 10)
    assert.deepEqual(cols, [[0, 1, 2, 3]])
  })

  it("seeds the first row with one item per column", () => {
    const cols = distributeMasonryIndices(2, 2, [100, 100], 10)
    assert.deepEqual(cols[0], [0])
    assert.deepEqual(cols[1], [1])
  })

  it("assigns the third item to the shorter column", () => {
    const cols = distributeMasonryIndices(3, 2, [300, 100, 50], 10)
    assert.deepEqual(cols[0], [0])
    assert.deepEqual(cols[1], [1, 2])
  })
})