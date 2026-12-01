import { describe, expect, it } from "vitest"
import {
  leaderboardListRowsAfterPodium,
  leaderboardPinnedViewerRow,
  leaderboardPodiumRows,
  leaderboardViewerRow,
  type LeaderboardTableRow,
} from "./leaderboardPresentation"

function row(rank: number, userId: string): LeaderboardTableRow {
  return {
    rank,
    userId,
    primaryMetric: "$0",
    secondaryMetric: "0",
    pnlForColor: 0,
  }
}

describe("leaderboard presentation splits", () => {
  it("splits podium and list rows", () => {
    const rows = [row(1, "a"), row(2, "b"), row(3, "c"), row(4, "d")]
    expect(leaderboardPodiumRows(rows).map((r) => r.rank)).toEqual([1, 2, 3])
    expect(leaderboardListRowsAfterPodium(rows).map((r) => r.rank)).toEqual([4])
  })

  it("handles fewer than three traders", () => {
    const rows = [row(1, "a")]
    expect(leaderboardPodiumRows(rows)).toHaveLength(1)
    expect(leaderboardListRowsAfterPodium(rows)).toHaveLength(0)
  })

  it("pins viewer when rank is below first screen", () => {
    const rows = Array.from({ length: 8 }, (_, i) => row(i + 1, `u${i}`))
    expect(leaderboardPinnedViewerRow(rows, "u5")).toBeNull()
    expect(leaderboardPinnedViewerRow(rows, "u6")?.rank).toBe(7)
    expect(leaderboardViewerRow(rows, "u2")?.rank).toBe(3)
    expect(leaderboardViewerRow(rows, "missing")).toBeNull()
  })
})