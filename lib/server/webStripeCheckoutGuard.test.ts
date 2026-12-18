import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { resolveWebCheckoutAllowedFromSnapshot } from "../webStripeCheckoutGuard.ts"
import { USER_FACING_ERROR_MESSAGES } from "../userFacingError.ts"

describe("resolveWebCheckoutAllowedFromSnapshot", () => {
  it("fails closed when settings are missing", () => {
    const result = resolveWebCheckoutAllowedFromSnapshot({
      flags: {
        iosPaywallEnabled: true,
        webPaywallEnabled: true,
        entitlementEnforcementEnabled: true,
      },
      settingsPresent: false,
      globalIosPaywallEnabled: true,
      accountIosPaywallOverride: null,
    })
    assert.equal(result.allowed, false)
    if (!result.allowed) {
      assert.equal(result.code, "BILLING_UNAVAILABLE")
      assert.equal(result.error, USER_FACING_ERROR_MESSAGES.BILLING_UNAVAILABLE)
    }
  })

  it("blocks checkout when web paywall is disabled", () => {
    const result = resolveWebCheckoutAllowedFromSnapshot({
      flags: {
        iosPaywallEnabled: false,
        webPaywallEnabled: false,
        entitlementEnforcementEnabled: false,
      },
      settingsPresent: true,
      globalIosPaywallEnabled: false,
      accountIosPaywallOverride: null,
    })
    assert.equal(result.allowed, false)
    if (!result.allowed) {
      assert.equal(result.code, "WEB_CHECKOUT_DISABLED")
    }
  })

  it("allows checkout when web paywall is enabled", () => {
    const result = resolveWebCheckoutAllowedFromSnapshot({
      flags: {
        iosPaywallEnabled: false,
        webPaywallEnabled: true,
        entitlementEnforcementEnabled: true,
      },
      settingsPresent: true,
      globalIosPaywallEnabled: false,
      accountIosPaywallOverride: null,
    })
    assert.equal(result.allowed, true)
  })
})