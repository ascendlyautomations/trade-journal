import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  appleOfferCodeSetupStatusLabel,
  resolveAppleOfferCodeSetupStatus,
} from "./affiliateAppleOfferSetupStatus.ts"

describe("resolveAppleOfferCodeSetupStatus", () => {
  it("is not applicable for non-affiliates", () => {
    assert.equal(
      resolveAppleOfferCodeSetupStatus({
        isApprovedAffiliate: false,
        affiliateCode: "ABC",
        appleRedemptions: 5,
      }),
      "not_applicable"
    )
  })

  it("needs ASC code when approved but zero Apple redemptions", () => {
    assert.equal(
      resolveAppleOfferCodeSetupStatus({
        isApprovedAffiliate: true,
        affiliateCode: "ABC",
        appleRedemptions: 0,
      }),
      "needs_asc_code"
    )
  })

  it("reporting when Apple redemptions exist", () => {
    assert.equal(
      resolveAppleOfferCodeSetupStatus({
        isApprovedAffiliate: true,
        affiliateCode: "ABC",
        appleRedemptions: 1,
      }),
      "reporting"
    )
  })
})

describe("appleOfferCodeSetupStatusLabel", () => {
  it("returns human labels", () => {
    assert.match(appleOfferCodeSetupStatusLabel("needs_asc_code"), /App Store Connect/)
    assert.match(appleOfferCodeSetupStatusLabel("reporting"), /reporting/i)
  })
})