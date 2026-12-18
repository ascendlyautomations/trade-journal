import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  membershipManagementVisibility,
  membershipPlanHeadline,
} from "./membershipBillingPresentation.ts"

describe("membership plan headline", () => {
  it("does not label unknown entitlement as Free", () => {
    assert.equal(membershipPlanHeadline("unknown"), "Checking plan…")
    assert.equal(membershipPlanHeadline("free"), "Free")
    assert.equal(membershipPlanHeadline("pro"), "TraxPro")
  })
})

describe("membership management visibility", () => {
  it("routes Apple subscribers away from Stripe portal", () => {
    const v = membershipManagementVisibility({
      recognizedPro: true,
      billingProvider: "apple",
      planAccess: "pro",
      hasStripeCustomerId: true,
      appleSubscriptionLive: true,
    })
    assert.equal(v.showAppleBilling, true)
    assert.equal(v.showStripePortal, false)
  })

  it("shows Stripe portal for Stripe-billed Pro", () => {
    const v = membershipManagementVisibility({
      recognizedPro: true,
      billingProvider: "stripe",
      planAccess: "pro",
      hasStripeCustomerId: true,
      appleSubscriptionLive: false,
    })
    assert.equal(v.showStripePortal, true)
    assert.equal(v.showAppleBilling, false)
  })

  it("allows Stripe portal for free users with Stripe customer id (existing contract)", () => {
    const v = membershipManagementVisibility({
      recognizedPro: false,
      billingProvider: "unknown",
      planAccess: "free",
      hasStripeCustomerId: true,
      appleSubscriptionLive: false,
    })
    assert.equal(v.showStripePortal, true)
  })

  it("surfaces granted messaging without store management", () => {
    const v = membershipManagementVisibility({
      recognizedPro: true,
      billingProvider: "granted",
      planAccess: "pro",
      hasStripeCustomerId: false,
      appleSubscriptionLive: false,
    })
    assert.equal(v.showGrantedMessaging, true)
    assert.equal(v.showStripePortal, false)
  })
})