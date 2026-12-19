import assert from "node:assert/strict"
import test from "node:test"
import {
  dashboardSignedPnlKpiClass,
  dashboardSignedPnlPositiveFlag,
  dashboardSignedPnlTailwindClass,
} from "./dashboardDailyRecordsDisplay.ts"
import { signedPnlTextClass } from "./financialPresentation.ts"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
} from "./webAppearance/semanticColorContract.ts"

test("dashboardSignedPnlPositiveFlag treats zero as neutral", () => {
  assert.equal(dashboardSignedPnlPositiveFlag(0), undefined)
  assert.equal(dashboardSignedPnlPositiveFlag(55), true)
  assert.equal(dashboardSignedPnlPositiveFlag(-1), false)
})

test("dashboard P/L tailwind helpers align with signedPnlTextClass", () => {
  for (const value of [55, -12, 0]) {
    assert.equal(dashboardSignedPnlTailwindClass(value), signedPnlTextClass(value))
  }
})

test("dashboardSignedPnlKpiClass uses semantic financial tokens", () => {
  assert.ok(dashboardSignedPnlKpiClass(10).includes(TT_FINANCIAL_POSITIVE_CLASS))
  assert.ok(dashboardSignedPnlKpiClass(-10).includes(TT_FINANCIAL_NEGATIVE_CLASS))
  assert.ok(dashboardSignedPnlKpiClass(0).includes("tt-dash-value"))
  const zeroClass = dashboardSignedPnlKpiClass(0)
  assert.equal(zeroClass.includes("text-green-400"), false)
  assert.equal(zeroClass.includes("text-red-400"), false)
})