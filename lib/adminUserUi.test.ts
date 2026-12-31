import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  adminUserBanBadgeTone,
  adminUserIsPro,
  adminUserProBadgeTone,
} from "@/lib/adminUserUi"

describe("adminUserUi", () => {
  it("derives pro status from subscription fields", () => {
    assert.equal(adminUserIsPro({ is_pro: true, subscription_status: "" }), true)
    assert.equal(adminUserProBadgeTone({ is_pro: false, subscription_status: "" }), "neutral")
  })

  it("maps ban state to danger tone", () => {
    assert.equal(adminUserBanBadgeTone({ is_banned: true }), "danger")
    assert.equal(adminUserBanBadgeTone({ is_banned: false }), "success")
  })
})