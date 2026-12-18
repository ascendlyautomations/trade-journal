import assert from "node:assert/strict"
import test from "node:test"
import { outcomeTextClass, signedPnlTextClass } from "./financialPresentation.ts"
import {
  TT_FINANCIAL_NEGATIVE_CLASS,
  TT_FINANCIAL_POSITIVE_CLASS,
  TT_TEXT_PRIMARY_CLASS,
} from "./webAppearance/semanticColorContract.ts"

test("signedPnlTextClass maps sign to financial tokens", () => {
  assert.equal(signedPnlTextClass(1), TT_FINANCIAL_POSITIVE_CLASS)
  assert.equal(signedPnlTextClass(-0.01), TT_FINANCIAL_NEGATIVE_CLASS)
  assert.equal(signedPnlTextClass(0), TT_TEXT_PRIMARY_CLASS)
})

test("outcomeTextClass treats zero as neutral primary text", () => {
  assert.equal(outcomeTextClass(0), TT_TEXT_PRIMARY_CLASS)
})