import assert from "node:assert/strict"
import test from "node:test"
import { parseAffiliatePayoutBalance } from "./affiliatePayoutBalance.ts"

test("parseAffiliatePayoutBalance includes reconciliation fields", () => {
  const parsed = parseAffiliatePayoutBalance({
    referralCount: 4,
    lifetimeCommissions: 120,
    totalAdjustments: -15,
    totalEarnings: 105,
    totalPaid: 80,
    earningsSinceLastPayout: 10,
    pendingReserved: 5,
    approvedReserved: 15,
    availableToRequest: 5,
    minimumPayout: 100,
    canRequest: false,
  })

  assert.ok(parsed)
  assert.equal(parsed!.lifetimeCommissions, 120)
  assert.equal(parsed!.totalAdjustments, -15)
  assert.equal(parsed!.totalEarnings, 105)
  assert.equal(parsed!.availableToRequest, 5)
  assert.equal(parsed!.canRequest, false)
})

test("parseAffiliatePayoutBalance backward compatible without lifetimeCommissions", () => {
  const parsed = parseAffiliatePayoutBalance({
    totalEarnings: 50,
    totalPaid: 0,
    earningsSinceLastPayout: 50,
    availableToRequest: 50,
  })
  assert.ok(parsed)
  assert.equal(parsed!.lifetimeCommissions, 50)
  assert.equal(parsed!.totalAdjustments, 0)
})