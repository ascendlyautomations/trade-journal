import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  profilePinnedSetsFromRows,
  sortProfileAchievementsForGallery,
  sortProfileTradesPinnedFirst,
} from "./profilePinnedContent.ts"
import type { Achievement } from "./achievements.ts"

describe("profilePinnedContent", () => {
  it("sortProfileTradesPinnedFirst puts pinned trades first", () => {
    const rows = [
      { id: "a", created_at: "2024-01-02", is_pinned: false },
      { id: "b", created_at: "2024-01-01", is_pinned: true },
      { id: "c", created_at: "2024-01-03", is_pinned: false },
    ]
    const sorted = sortProfileTradesPinnedFirst(rows)
    assert.equal(sorted[0].id, "b")
    assert.equal(sorted[1].id, "c")
    assert.equal(sorted[2].id, "a")
  })

  it("sortProfileAchievementsForGallery respects showcase pin positions", () => {
    const a = {
      id: "1",
      is_featured: false,
      achieved_at: "2024-02-01",
      sort_order: 0,
    } as Achievement
    const b = {
      id: "2",
      is_featured: true,
      achieved_at: "2024-03-01",
      sort_order: 0,
    } as Achievement
    const c = {
      id: "3",
      is_featured: false,
      achieved_at: "2024-01-01",
      sort_order: 0,
    } as Achievement
    const pinned = new Map<string, number>([["3", 1]])
    const sorted = sortProfileAchievementsForGallery([a, b, c], pinned)
    assert.deepEqual(sorted.map((row) => row.id), ["3", "2", "1"])
  })

  it("profilePinnedSetsFromRows maps types", () => {
    const sets = profilePinnedSetsFromRows([
      {
        content_type: "achievement",
        content_id: "uuid-1",
        position: 2,
      },
      {
        content_type: "trade",
        content_id: "uuid-2",
        position: 1,
      },
    ])
    assert.equal(sets.trades.has("uuid-2"), true)
    assert.equal(sets.achievements.get("uuid-1"), 2)
  })
})