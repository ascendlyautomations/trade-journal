import assert from "node:assert/strict"
import test from "node:test"
import { computeAffiliateCommissionClawback } from "./affiliateCommissionReversal.ts"

test("proportional commission clawback", () => {
  assert.equal(
    computeAffiliateCommissionClawback({
      originalCommission: 18,
      originalTransactionAmountMajor: 100,
      refundAmountMajor: 50,
    }),
    9
  )
  assert.equal(
    computeAffiliateCommissionClawback({
      originalCommission: 18,
      originalTransactionAmountMajor: 100,
      refundAmountMajor: 100,
    }),
    18
  )
  assert.equal(
    computeAffiliateCommissionClawback({
      originalCommission: 18,
      originalTransactionAmountMajor: 0,
      refundAmountMajor: 10,
    }),
    0
  )
})