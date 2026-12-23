import assert from "node:assert/strict"
import test from "node:test"
import {
  computeAffiliateCommissionClawback,
  computeIncrementalCommissionClawback,
  computeIncrementalCommissionRestoration,
  sumRestoredCommissionMajor,
  sumReversedCommissionMajor,
} from "./affiliateCommissionReversal.ts"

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

test("incremental clawback respects cumulative Stripe refunds", () => {
  const base = {
    originalCommission: 18,
    originalTransactionAmountMajor: 100,
  }
  const first = computeIncrementalCommissionClawback({
    ...base,
    cumulativeReversalBasisMajor: 50,
    alreadyReversedMajor: 0,
  })
  assert.equal(first, 9)

  const second = computeIncrementalCommissionClawback({
    ...base,
    cumulativeReversalBasisMajor: 100,
    alreadyReversedMajor: 9,
  })
  assert.equal(second, 9)

  const duplicate = computeIncrementalCommissionClawback({
    ...base,
    cumulativeReversalBasisMajor: 100,
    alreadyReversedMajor: 18,
  })
  assert.equal(duplicate, 0)
})

test("incremental clawback cannot exceed original commission", () => {
  const clawback = computeIncrementalCommissionClawback({
    originalCommission: 18,
    originalTransactionAmountMajor: 100,
    cumulativeReversalBasisMajor: 200,
    alreadyReversedMajor: 10,
  })
  assert.equal(clawback, 8)
})

test("dispute restoration capped by net reversed commission", () => {
  const restored = computeIncrementalCommissionRestoration({
    originalCommission: 18,
    originalTransactionAmountMajor: 100,
    reinstatedAmountMajor: 100,
    alreadyReversedMajor: 18,
    alreadyRestoredMajor: 0,
  })
  assert.equal(restored, 18)

  const partialRestore = computeIncrementalCommissionRestoration({
    originalCommission: 18,
    originalTransactionAmountMajor: 100,
    reinstatedAmountMajor: 50,
    alreadyReversedMajor: 18,
    alreadyRestoredMajor: 9,
  })
  assert.equal(partialRestore, 0)
})

test("adjustment sum helpers", () => {
  assert.equal(sumReversedCommissionMajor([-9, -9, 3]), 18)
  assert.equal(sumRestoredCommissionMajor([-9, 3, 5]), 8)
})

test("paid-out carryforward scenario: negative net with zero available", () => {
  const lifetimeCommissions = 100
  const adjustments = -30
  const net = lifetimeCommissions + adjustments
  const paid = 90
  const since = net - paid
  assert.equal(since, -20)
  const available = Math.max(0, since)
  assert.equal(available, 0)
})