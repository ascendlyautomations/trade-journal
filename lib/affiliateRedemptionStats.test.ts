import assert from "node:assert/strict"
import test from "node:test"
import { parseAdminAffiliateRedemptionStats, parseAffiliateOwnRedemptionStats } from "./affiliateRedemptionStats.ts"

test("parseAdminAffiliateRedemptionStats", () => {
  const rows = parseAdminAffiliateRedemptionStats([
    {
      affiliate_id: "a1",
      affiliate_code: "BOB",
      stripe_redemptions: 2,
      apple_redemptions: 5,
      total_redemptions: 7,
      is_active: true,
    },
  ])
  assert.equal(rows.length, 1)
  assert.equal(rows[0].totalRedemptions, 7)
})

test("parseAffiliateOwnRedemptionStats", () => {
  const s = parseAffiliateOwnRedemptionStats({
    affiliate_code: "BOB",
    stripe_redemptions: 1,
    apple_redemptions: 3,
    total_redemptions: 4,
    apple_last_synced_at: "2026-12-20T12:00:00.000Z",
  })
  assert.equal(s.totalRedemptions, 4)
  assert.equal(s.appleLastSyncedAt, "2026-12-20T12:00:00.000Z")
})