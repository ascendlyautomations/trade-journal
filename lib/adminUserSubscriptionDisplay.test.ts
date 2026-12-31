import assert from "node:assert/strict"
import test from "node:test"
import {
  adminUserSubscriptionFilterToRpcPro,
  adminUserSubscriptionMatchesFilter,
  classifyAdminUserSubscriptionFromDirectory,
  classifyAdminUserSubscriptionFromEntitlement,
} from "@/lib/adminUserSubscriptionDisplay"
import { buildTraxProEntitlementSnapshot } from "@/lib/traxProEntitlement"

test("directory classifies trialing and manual pro without implying payment", () => {
  const trial = classifyAdminUserSubscriptionFromDirectory({
    is_pro: false,
    subscription_status: "trialing",
  })
  assert.equal(trial.id, "free_trial")

  const manual = classifyAdminUserSubscriptionFromDirectory({
    is_pro: true,
    subscription_status: "",
  })
  assert.equal(manual.id, "complimentary_pro")
  assert.ok(manual.directoryLimitation)
})

test("subscription filter maps to RPC pro flags", () => {
  assert.equal(adminUserSubscriptionFilterToRpcPro("free"), "non_pro")
  assert.equal(adminUserSubscriptionFilterToRpcPro("pro_access"), "pro")
  assert.equal(adminUserSubscriptionFilterToRpcPro("trialing"), "all")
})

test("client refine filters match directory classification", () => {
  const row = { is_pro: true, subscription_status: "trialing" }
  assert.equal(adminUserSubscriptionMatchesFilter(row, "trialing"), true)
  assert.equal(adminUserSubscriptionMatchesFilter(row, "complimentary"), false)
})

test("entitlement snapshot distinguishes Apple and manual sources", () => {
  const manual = classifyAdminUserSubscriptionFromEntitlement(
    buildTraxProEntitlementSnapshot(
      { is_pro: true, creator_access: false, subscription_status: null },
      null
    )
  )
  assert.equal(manual.id, "complimentary_pro")

  const apple = classifyAdminUserSubscriptionFromEntitlement(
    buildTraxProEntitlementSnapshot(null, {
      id: "x",
      user_id: "u",
      product_id: "p",
      original_transaction_id: "t",
      latest_transaction_id: "t",
      billing_interval: "month",
      expires_at: new Date(Date.now() + 86400000).toISOString(),
      status: "active",
      revoked_at: null,
      environment: "Production",
      purchased_at: null,
      last_verified_at: new Date().toISOString(),
    })
  )
  assert.equal(apple.id, "paid_pro")
  assert.match(apple.label, /Apple/)
})