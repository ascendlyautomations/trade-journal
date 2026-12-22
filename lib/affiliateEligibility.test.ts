import assert from "node:assert/strict"
import test from "node:test"
import {
  isAffiliateMembershipActive,
  resolveAffiliateDashboardPhase,
} from "./affiliateEligibility.ts"
import type { AffiliateApplicationRow } from "./affiliateApplication.ts"

const app = (status: string): AffiliateApplicationRow => ({
  id: "a",
  user_id: "u",
  social_handle: null,
  followers: null,
  requested_code: null,
  status,
  has_edited: false,
  created_at: null,
  reviewed_at: null,
  reviewed_by: null,
})

test("affiliate membership active unless explicitly disabled", () => {
  assert.equal(isAffiliateMembershipActive({ is_active: true }), true)
  assert.equal(isAffiliateMembershipActive({ is_active: null }), true)
  assert.equal(isAffiliateMembershipActive({ is_active: false }), false)
})

test("dashboard phases", () => {
  assert.equal(
    resolveAffiliateDashboardPhase({ application: null, affiliate: null }),
    "never_applied"
  )
  assert.equal(
    resolveAffiliateDashboardPhase({
      application: app("pending"),
      affiliate: null,
    }),
    "pending"
  )
  assert.equal(
    resolveAffiliateDashboardPhase({
      application: app("rejected"),
      affiliate: null,
    }),
    "rejected"
  )
  assert.equal(
    resolveAffiliateDashboardPhase({
      application: app("approved"),
      affiliate: null,
    }),
    "approved_processing"
  )
  assert.equal(
    resolveAffiliateDashboardPhase({
      application: app("approved"),
      affiliate: {
        id: "1",
        user_id: "u",
        code: "TRAX",
        is_active: true,
      },
    }),
    "approved_active"
  )
  assert.equal(
    resolveAffiliateDashboardPhase({
      application: app("approved"),
      affiliate: {
        id: "1",
        user_id: "u",
        code: "TRAX",
        is_active: false,
      },
    }),
    "approved_suspended"
  )
})