import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  legacyDashboardScopeRequiresCompleteHistory,
  shouldBlockLegacyDashboardMetrics,
} from "./legacyAnalyticsCompleteness.ts"

describe("legacyDashboardScopeRequiresCompleteHistory", () => {
  it("requires complete history for all-time", () => {
    assert.equal(
      legacyDashboardScopeRequiresCompleteHistory({
        timeFilter: "all",
        customRangeStart: "",
        customRangeEnd: "",
      }),
      true
    )
  })

  it("requires complete history for filled custom range", () => {
    assert.equal(
      legacyDashboardScopeRequiresCompleteHistory({
        timeFilter: "custom",
        customRangeStart: "2024-01-01",
        customRangeEnd: "2024-06-01",
      }),
      true
    )
  })

  it("does not require complete history for preset windows", () => {
    assert.equal(
      legacyDashboardScopeRequiresCompleteHistory({
        timeFilter: "30d",
        customRangeStart: "",
        customRangeEnd: "",
      }),
      false
    )
  })

  it("does not require complete history when drilling into a single day", () => {
    assert.equal(
      legacyDashboardScopeRequiresCompleteHistory({
        timeFilter: "all",
        customRangeStart: "",
        customRangeEnd: "",
        selectedDate: "2024-03-15",
      }),
      false
    )
  })
})

describe("shouldBlockLegacyDashboardMetrics", () => {
  it("blocks when legacy scope needs full history and analytics cache is incomplete", () => {
    assert.equal(
      shouldBlockLegacyDashboardMetrics({
        dashboardAnalyticsV3Eligible: false,
        scopeRequiresCompleteHistory: true,
        analyticsHistoryComplete: false,
      }),
      true
    )
  })

  it("does not block when V3 is eligible", () => {
    assert.equal(
      shouldBlockLegacyDashboardMetrics({
        dashboardAnalyticsV3Eligible: true,
        scopeRequiresCompleteHistory: true,
        analyticsHistoryComplete: false,
      }),
      false
    )
  })

  it("does not block when analytics history is complete", () => {
    assert.equal(
      shouldBlockLegacyDashboardMetrics({
        dashboardAnalyticsV3Eligible: false,
        scopeRequiresCompleteHistory: true,
        analyticsHistoryComplete: true,
      }),
      false
    )
  })

  it("does not block preset scopes", () => {
    assert.equal(
      shouldBlockLegacyDashboardMetrics({
        dashboardAnalyticsV3Eligible: false,
        scopeRequiresCompleteHistory: false,
        analyticsHistoryComplete: false,
      }),
      false
    )
  })
})