import assert from "node:assert/strict"
import test from "node:test"
import {
  parseAppleOfferReportDate,
  parseSubscriptionOfferCodeRedemptionTsv,
} from "./appleOfferCodeRedemptionReport.ts"

test("parseAppleOfferReportDate converts MM/DD/YYYY to ISO", () => {
  assert.equal(parseAppleOfferReportDate("12/3/2026"), "2026-12-03")
  assert.equal(parseAppleOfferReportDate("1/9/2025"), "2025-01-09")
  assert.equal(parseAppleOfferReportDate("bad"), null)
})

test("parseSubscriptionOfferCodeRedemptionTsv", () => {
  const tsv = [
    "Date\tApp Name\tApp Apple ID\tSubscription Name\tSubscription Apple ID\tOffer Reference Name\tOffer Code\tTerritory\tRedemptions",
    "12/01/2026\tTradeTraxs\t123\tTraxPro Monthly\t456\tAffiliate Winter\tBOB10\tUS\t2",
    "12/01/2026\tTradeTraxs\t123\tTraxPro Monthly\t456\tAffiliate Winter\tBOB10\tCA\t1",
  ].join("\n")

  const rows = parseSubscriptionOfferCodeRedemptionTsv(tsv)
  assert.equal(rows.length, 2)
  assert.equal(rows[0].reportDate, "2026-12-01")
  assert.equal(rows[0].offerCode, "BOB10")
  assert.equal(rows[0].subscriptionAppleId, "456")
  assert.equal(rows[0].territory, "US")
  assert.equal(rows[0].redemptions, 2)
})