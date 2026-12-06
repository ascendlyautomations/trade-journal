import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { isProActive } from "../subscription.ts"
import {
  resolveBillingProvider,
  resolveClientProAccess,
  type BillingEntitlementSnapshot,
} from "../billingEntitlement.ts"

function snap(
  overrides: Partial<BillingEntitlementSnapshot> &
    Pick<BillingEntitlementSnapshot, "traxProActive" | "source" | "plan">
): BillingEntitlementSnapshot {
  return {
    billingInterval: null,
    subscriptionStatus: null,
    trialEndsAt: null,
    currentPeriodEndsAt: null,
    cancelAtPeriodEnd: false,
    appleExpiresAt: null,
    appleProductId: null,
    accessExpiresAt: null,
    issuedAt: "2026-10-17T00:00:00.000Z",
    appleSubscriptionStatus: null,
    appleRevokedAt: null,
    ...overrides,
  }
}

describe("E2-005 entitlement resolution matrix (client contracts)", () => {
  it("unknown entitlement status stays unknown — not free", () => {
    assert.equal(
      resolveClientProAccess({
        signedIn: true,
        profileIsPro: false,
        status: "loading",
        traxProActive: null,
      }),
      "unknown"
    )
  })

  it("trial profile row resolves Pro via isProActive", () => {
    const trialEnd = new Date(Date.now() + 7 * 86_400_000).toISOString()
    assert.equal(
      isProActive({
        is_pro: false,
        subscription_status: "trialing",
        trial_end: trialEnd,
      }),
      true
    )
  })

  it("expired subscription is not Pro", () => {
    assert.equal(
      isProActive({
        is_pro: false,
        subscription_status: "canceled",
        trial_end: null,
      }),
      false
    )
  })

  it("Apple and Stripe providers remain distinct", () => {
    const apple = snap({
      traxProActive: true,
      source: "apple",
      plan: "pro",
      appleSubscriptionStatus: "active",
    })
    const stripe = snap({
      traxProActive: true,
      source: "stripe",
      plan: "pro",
      subscriptionStatus: "active",
    })
    assert.equal(resolveBillingProvider(apple), "apple")
    assert.equal(resolveBillingProvider(stripe), "stripe")
  })

  it("snapshot Pro overrides stale profile is_pro false", () => {
    assert.equal(
      resolveClientProAccess({
        signedIn: true,
        profileIsPro: false,
        status: "ready",
        traxProActive: true,
      }),
      "pro"
    )
  })
})