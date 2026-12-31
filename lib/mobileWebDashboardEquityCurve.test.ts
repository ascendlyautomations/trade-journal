import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"

// Source contracts catch accidental responsive chart regressions without a browser session.
const source = readFileSync(
  new URL("../app/components/dashboard/DashboardEquityCurve.tsx", import.meta.url),
  "utf8"
)
const mobileStart = source.indexOf('  if (variant === "mobile") {')
const heroStart = source.indexOf('  if (variant === "hero") {')
assert.ok(mobileStart >= 0 && heroStart > mobileStart)
const mobile = source.slice(mobileStart, heroStart)

test("mobile equity plot mounts in a fixed-height responsive frame", () => {
  assert.match(mobile, /style=\{\{ height: MOBILE_WEB_CHART\.equityHeight \}\}/)
  assert.match(mobile, /<ResponsiveContainer width="100%" height="100%">/)
  assert.doesNotMatch(mobile, /<ChartWhenSized\b/)
  assert.match(source.slice(heroStart), /<ChartWhenSized height=\{300\}/)
  assert.match(source.slice(heroStart), /<V2HeroEquityPlot>/)
})

test("mobile equity and drawdown floor retain visible single-point markers", () => {
  assert.match(
    mobile,
    /dataKey="equity"[\s\S]*?dot=\{\s*data\.length === 1\s*\? \{ r: 3, fill: chartStrokePositive, strokeWidth: 0 \}\s*: false\s*\}/
  )
  assert.match(
    mobile,
    /dataKey="drawdownFloor"[\s\S]*?dot=\{\s*data\.length === 1\s*\? \{ r: 3, fill: chartStrokeNegative, strokeWidth: 0 \}\s*: false\s*\}/
  )
  assert.match(mobile, /<LineChart\s+data=\{data\}/)
})

test("mobile equity keeps empty and drawdown conditions", () => {
  assert.match(
    source,
    /data\.length === 0 \|\|\s*\(!equityCurveUsesAccountBalance && totalTrades === 0\)/
  )
  assert.match(mobile, /showEmpty \? \(\s*<ChartEmptyState \/>/)
  assert.match(mobile, /showFloorSeries \? \(/)
  assert.match(mobile, /showDrawdownLimitLine \? \(\s*<DrawdownLimitReferenceLine y=\{drawdownLimitLineY\} \/>/)
  assert.match(mobile, /onClick=\{onOpenDrawdownSettings\}/)
})