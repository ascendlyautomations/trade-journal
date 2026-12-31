import assert from "node:assert/strict"
import test from "node:test"
import type { CustomAppearancePalette } from "./customPalette.ts"
import { chartExtensionsFromPalette } from "./deriveChartExtensionsFromPalette.ts"

const sample: CustomAppearancePalette = {
  page: "#0f1419",
  surface: "#1a2332",
  accent: "#3b82f6",
  accentSecondary: "#a855f7",
  text: "#f3f4f6",
  textSecondary: "#9ca3af",
  border: "#374151",
  positive: "#22c55e",
  negative: "#ef4444",
}

test("session categorical colors derive from accents, not profit or loss", () => {
  const ext = chartExtensionsFromPalette(sample, false, "#8b949e")
  const sessionKeys = [
    "--tt-cat-session-ny-am",
    "--tt-cat-session-london",
    "--tt-cat-session-asia",
    "--tt-cat-session-ny-pm",
  ] as const

  for (const key of sessionKeys) {
    const value = ext[key]
    assert.ok(value, key)
    assert.notEqual(value, sample.positive, `${key} must not use profit color`)
    assert.notEqual(value, sample.negative, `${key} must not use loss color`)
  }

  assert.equal(ext["--tt-cat-session-asia"], sample.accentSecondary)
  assert.equal(ext["--tt-chart-series-secondary"], sample.accentSecondary)
})

test("session colors differ across buckets for distinguishable legend and donut", () => {
  const ext = chartExtensionsFromPalette(sample, true, "#6b7280")
  const values = new Set([
    ext["--tt-cat-session-ny-am"],
    ext["--tt-cat-session-ny-lunch"],
    ext["--tt-cat-session-london"],
    ext["--tt-cat-session-asia"],
    ext["--tt-cat-session-ny-pm"],
  ])
  assert.ok(values.size >= 4, "expected at least four distinct session fills")
})