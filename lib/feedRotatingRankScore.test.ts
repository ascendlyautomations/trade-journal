import { describe, it } from "node:test"
import assert from "node:assert/strict"

/** v2.1 mirror */
function scoreV21(params: {
  ageHours: number
  hoursSinceView: number | null
  jitter?: number
}) {
  const recency = 24 * Math.exp(-params.ageHours / 72)
  const jitter = params.jitter ?? 0
  if (params.hoursSinceView === null) return recency + 30 + jitter
  const viewPenalty = 50 * Math.exp(-params.hoursSinceView / 36)
  return recency - viewPenalty + jitter
}

/** v2.2 mirror — must stay aligned with migration `_v2_feed_score` 7-arg. */
function scoreV22(params: {
  ageHours: number
  hoursSinceView: number | null
  impressionCount?: number | null
  jitter?: number
}) {
  const jitter = params.jitter ?? 0
  const recency = 24 * Math.exp(-params.ageHours / 72)
  if (params.hoursSinceView === null) return recency + 30 + jitter
  const imp = Math.max(params.impressionCount ?? 0, 0)
  const h = params.hoursSinceView
  const viewPenalty = 50 * Math.exp(-h / 36)
  const repeatPenalty =
    imp <= 0
      ? 0
      : Math.min(22, 2 * Math.max(imp - 1, 0)) * Math.exp(-h / 48)
  return recency - viewPenalty - repeatPenalty + jitter
}

function topFiveIds(items: Array<{ id: string } & Parameters<typeof scoreV22>[0]>) {
  return [...items]
    .map((it) => ({ id: it.id, score: scoreV22(it) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 5)
    .map((x) => x.id)
}

describe("feed rotating rank v2.2 repeat exposure", () => {
  it("production: runner-up score strictly greater than sticky (logged components)", () => {
    const ageSticky = -72 * Math.log(16.2982 / 24)
    const runnerRecency = 7.430336
    const ageRunner = -72 * Math.log(runnerRecency / 24)
    const sticky = scoreV22({
      ageHours: ageSticky,
      hoursSinceView: 1e-9,
      impressionCount: 37,
      jitter: 0.0878,
    })
    const runner = scoreV22({
      ageHours: ageRunner,
      hoursSinceView: 1e-9,
      impressionCount: 6,
      jitter: 0.05,
    })
    const stickyV21 = scoreV21({
      ageHours: ageSticky,
      hoursSinceView: 1e-9,
      jitter: 0.0878,
    })
    const runnerV21 = runnerRecency - 50 + 0.05
    assert.ok(stickyV21 > runnerV21, "v2.1 sticky was #1")
    assert.ok(
      runner > sticky,
      `runner (${runner.toFixed(4)}) must beat sticky (${sticky.toFixed(4)})`
    )
    assert.ok(
      Math.abs(stickyV21 + 33.614032) < 0.05,
      "v2.1 sticky matches logged score"
    )
    assert.ok(
      Math.abs(runnerV21 + 42.569664) < 0.05,
      "v2.1 runner matches logged score"
    )
  })

  it("preserves strong unseen prioritization over recently viewed", () => {
    const unseen = scoreV22({ ageHours: 48, hoursSinceView: null })
    const viewed = scoreV22({
      ageHours: 2,
      hoursSinceView: 0,
      impressionCount: 1,
    })
    assert.ok(unseen > viewed)
  })

  it("repeat penalty decays with hours_since_view", () => {
    const fresh = scoreV22({
      ageHours: 24,
      hoursSinceView: 0,
      impressionCount: 20,
    })
    const aged = scoreV22({
      ageHours: 24,
      hoursSinceView: 72,
      impressionCount: 20,
    })
    assert.ok(aged > fresh)
  })

  it("rotates top five across consecutive intentional refreshes", () => {
    const age0 = -72 * Math.log(16.2982 / 24)
    const pool = Array.from({ length: 34 }, (_, i) => ({
      id: `c${i}`,
      ageHours: age0 + i * 0.35,
      hoursSinceView: 1e-9,
      impressionCount: Math.max(1, 37 - i),
    }))
    const v21Top = [...pool]
      .map((it) => ({
        id: it.id,
        score: scoreV21({ ageHours: it.ageHours, hoursSinceView: it.hoursSinceView }),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => x.id)

    const extraById: Record<string, number> = {}
    const refreshes: string[][] = []
    for (let r = 0; r < 3; r += 1) {
      const scored = pool.map((it, i) => ({
        id: it.id,
        ageHours: it.ageHours,
        hoursSinceView: it.hoursSinceView,
        impressionCount: Math.max(1, 37 - i) + (extraById[it.id] ?? 0),
      }))
      const top = topFiveIds(scored)
      refreshes.push(top)
      for (const id of top) {
        extraById[id] = (extraById[id] ?? 0) + 8
      }
    }

    assert.notEqual(refreshes[0][0], v21Top[0], "v2.2 head leaves v2.1 sticky")
    assert.notDeepEqual(refreshes[1], refreshes[0])
    assert.notDeepEqual(refreshes[2], refreshes[1])
    assert.equal(v21Top[0], "c0")
    for (let slot = 0; slot < 5; slot += 1) {
      assert.ok(new Set(refreshes.map((t) => t[slot])).size >= 2)
    }
  })
})