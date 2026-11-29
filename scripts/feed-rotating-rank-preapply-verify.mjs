#!/usr/bin/env node
/**
 * Pre-apply: production score validation only (no success unless numerics invert rank).
 */
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

function scoreV21({ recency, hoursSinceView, jitter = 0 }) {
  if (hoursSinceView === null) return recency + 30 + jitter
  return recency - 50 * Math.exp(-hoursSinceView / 36) + jitter
}

function scoreV22({ recency, hoursSinceView, impressionCount = 0, jitter = 0 }) {
  if (hoursSinceView === null) return recency + 30 + jitter
  const imp = Math.max(impressionCount, 0)
  const h = hoursSinceView
  const viewPen = 50 * Math.exp(-h / 36)
  const repeat =
    imp <= 0 ? 0 : Math.min(22, 2 * Math.max(imp - 1, 0)) * Math.exp(-h / 48)
  return recency - viewPen - repeat + jitter
}

const sticky = {
  recency: 16.2982,
  impressions: 37,
  hoursSinceView: 1e-12,
  jitter: 0.0878,
}
const runner = {
  recency: 7.430336,
  impressions: 6,
  hoursSinceView: 1e-12,
  jitter: 0.05,
}

const stickyV21 = scoreV21({
  recency: sticky.recency,
  hoursSinceView: sticky.hoursSinceView,
  jitter: sticky.jitter,
})
const runnerV21 = scoreV21({
  recency: runner.recency,
  hoursSinceView: runner.hoursSinceView,
  jitter: runner.jitter,
})
const stickyV22 = scoreV22({
  recency: sticky.recency,
  hoursSinceView: sticky.hoursSinceView,
  impressionCount: sticky.impressions,
  jitter: sticky.jitter,
})
const runnerV22 = scoreV22({
  recency: runner.recency,
  hoursSinceView: runner.hoursSinceView,
  impressionCount: runner.impressions,
  jitter: runner.jitter,
})

console.log("Production validation (higher score = better rank)")
console.log(
  `v2.1  sticky=${stickyV21.toFixed(6)}  runner=${runnerV21.toFixed(6)}  sticky_wins=${stickyV21 > runnerV21}`
)
console.log(
  `v2.2  sticky=${stickyV22.toFixed(6)}  runner=${runnerV22.toFixed(6)}  runner_wins=${runnerV22 > stickyV22}`
)

assert.ok(stickyV21 > runnerV21, "baseline: sticky ranks above runner on v2.1")
assert.ok(
  runnerV22 > stickyV22,
  `required: runner (${runnerV22}) > sticky (${stickyV22}) on v2.2`
)

const mig = fs.readFileSync(
  path.join(root, "supabase/migrations/20261129130000_feed_rotating_rank_repeat_exposure.sql"),
  "utf8"
)
assert.match(mig, /feed_rank_impression_snapshots/)
assert.match(mig, /_v2_feed_rank_impression_count/)
assert.doesNotMatch(mig, /create or replace function public\._v2_feed_impression_count_at_rank/)
assert.match(mig, /feed_rotating_rank_repeat_exposure_v3/)

console.log("\nPASS — numerical results support runner beating sticky on v2.2")