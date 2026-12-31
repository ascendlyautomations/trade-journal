import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  ADMIN_ANALYTICS_TABS,
  adminAnalyticsTabFetchFlags,
} from "@/lib/adminAnalyticsTabs"

describe("adminAnalyticsTabs", () => {
  it("defines five platform analytics sections", () => {
    assert.equal(ADMIN_ANALYTICS_TABS.length, 5)
  })

  it("loads engagement bundle only on engagement tab", () => {
    assert.equal(adminAnalyticsTabFetchFlags("engagement").historical, true)
    assert.equal(adminAnalyticsTabFetchFlags("overview").historical, false)
  })

  it("loads legacy bundle only on overview", () => {
    assert.equal(adminAnalyticsTabFetchFlags("overview").legacy, true)
    assert.equal(adminAnalyticsTabFetchFlags("product-usage").legacy, false)
  })

  it("loads lifecycle on user-growth and lifecycle tabs", () => {
    assert.equal(adminAnalyticsTabFetchFlags("user-growth").lifecycle, true)
    assert.equal(adminAnalyticsTabFetchFlags("lifecycle").lifecycle, true)
    assert.equal(adminAnalyticsTabFetchFlags("engagement").lifecycle, false)
  })
})