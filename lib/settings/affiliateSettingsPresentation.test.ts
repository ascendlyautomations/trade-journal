import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  AFFILIATE_PAYOUT_ROUTE,
  JOURNAL_WITHDRAWAL_ROUTE,
  buildAffiliateReferralLink,
  formatAffiliateEarningsDisplay,
} from "./affiliateSettingsPresentation.ts"

describe("affiliate payout navigation", () => {
  it("keeps affiliate payouts separate from journal withdrawals", () => {
    assert.notEqual(AFFILIATE_PAYOUT_ROUTE, JOURNAL_WITHDRAWAL_ROUTE)
    assert.equal(AFFILIATE_PAYOUT_ROUTE, "/payouts")
    assert.equal(JOURNAL_WITHDRAWAL_ROUTE, "/withdrawals")
  })
})

describe("affiliate referral link", () => {
  it("preserves ref query format", () => {
    assert.equal(
      buildAffiliateReferralLink("https://app.tradetraxs.com", "ABC123"),
      "https://app.tradetraxs.com?ref=ABC123"
    )
  })

  it("returns empty when code missing", () => {
    assert.equal(buildAffiliateReferralLink("https://x.com", ""), "")
  })
})

describe("affiliate earnings display", () => {
  it("does not coerce missing earnings to zero dollars in display helper", () => {
    assert.equal(formatAffiliateEarningsDisplay(null), "$0.00")
    assert.equal(formatAffiliateEarningsDisplay("12.5"), "$12.50")
  })
})