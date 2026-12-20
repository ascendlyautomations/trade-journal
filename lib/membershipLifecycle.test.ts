import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  isStripePaymentProblemStatus,
  membershipLifecycleLabel,
  resolveMembershipLifecycleState,
} from "./membershipLifecycle.ts"

describe("membershipLifecycle", () => {
  it("detects Stripe payment problem statuses", () => {
    assert.equal(isStripePaymentProblemStatus("past_due"), true)
    assert.equal(isStripePaymentProblemStatus("unpaid"), true)
    assert.equal(isStripePaymentProblemStatus("active"), false)
  })

  it("shows payment_problem when profile status is past_due", () => {
    assert.equal(
      resolveMembershipLifecycleState({
        planAccess: "free",
        profile: { subscription_status: "past_due", stripe_customer_id: "cus_1" },
      }),
      "payment_problem"
    )
  })

  it("shows trialing for pro access with trialing status", () => {
    assert.equal(
      resolveMembershipLifecycleState({
        planAccess: "pro",
        profile: { subscription_status: "trialing", trial_end: "2099-01-01T00:00:00Z" },
      }),
      "trialing"
    )
  })

  it("shows cancel_scheduled when cancel_at_period_end is set", () => {
    assert.equal(
      resolveMembershipLifecycleState({
        planAccess: "pro",
        profile: {
          subscription_status: "active",
          cancel_at_period_end: true,
          current_period_end: "2099-06-01T00:00:00Z",
        },
      }),
      "cancel_scheduled"
    )
  })

  it("uses unknown when entitlement is loading", () => {
    assert.equal(
      resolveMembershipLifecycleState({ planAccess: "unknown", profile: {} }),
      "unknown"
    )
    assert.equal(membershipLifecycleLabel("unknown"), "Checking membership…")
  })
})