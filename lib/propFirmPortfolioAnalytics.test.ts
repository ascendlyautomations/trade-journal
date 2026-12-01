import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  buildPropFirmPortfolioRoi,
  countPropFirmAccountModes,
  sumCompletedPayoutAmountCents,
} from "./propFirmPortfolioAnalytics.ts"

describe("countPropFirmAccountModes", () => {
  it("counts eval and funded accounts", () => {
    const counts = countPropFirmAccountModes([
      { mode: "Eval" },
      { mode: "Funded" },
      { mode: "Funded" },
      { mode: "Live" },
    ])
    assert.equal(counts.total, 4)
    assert.equal(counts.eval, 1)
    assert.equal(counts.funded, 2)
    assert.equal(counts.other, 1)
  })
})

describe("sumCompletedPayoutAmountCents", () => {
  it("sums ended cycles with positive payout amounts", () => {
    const total = sumCompletedPayoutAmountCents({
      a: [
        { payout_amount: 1500, ended_at: "2024-06-01T00:00:00Z" },
        { payout_amount: 500, ended_at: null },
      ] as never[],
    })
    assert.equal(total, 150000)
  })
})

describe("buildPropFirmPortfolioRoi", () => {
  it("returns null ROI when spend is zero", () => {
    const roi = buildPropFirmPortfolioRoi({
      totalSpentCents: 0,
      totalPayoutsCents: 50000,
      netProfitCents: 50000,
    })
    assert.equal(roi.roiPercent, null)
    assert.equal(roi.roiLabel, "—")
  })

  it("computes ROI as net over spend", () => {
    const roi = buildPropFirmPortfolioRoi({
      totalSpentCents: 100000,
      totalPayoutsCents: 250000,
      netProfitCents: 150000,
    })
    assert.equal(roi.roiPercent, 150)
    assert.equal(roi.roiLabel, "+150.0%")
  })
})