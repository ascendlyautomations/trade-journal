import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { describe, it } from "node:test"
import {
  buildExpenseHistoryLineMeta,
  expenseTrackerBarHeight,
  expenseTrackerNetTone,
} from "./expenseTrackerPresentation.ts"
import type { PropFirmExpenseRecord } from "./propFirmExpenses.ts"
import { buildDemoExpenseTrackerBundle } from "./demoExpenseTrackerDataset.ts"

function expense(overrides: Partial<PropFirmExpenseRecord> = {}): PropFirmExpenseRecord {
  return {
    id: "1",
    userId: "u",
    propFirmName: "Apex",
    expenseType: "evaluation_purchase",
    costPerAccountCents: 1999,
    quantity: 1,
    totalCostCents: 1999,
    datePaid: "2026-10-01",
    paymentLabel: null,
    notes: null,
    accountId: null,
    source: "manual",
    trackerKind: "prop_firm",
    projectLabel: null,
    customCategory: null,
    recurrence: null,
    seriesId: "1",
    ...overrides,
  }
}

describe("expenseTrackerPresentation", () => {
  it("builds history meta without inventing account labels", () => {
    const row = buildExpenseHistoryLineMeta(expense(), undefined)
    assert.equal(row.primary, "Apex")
    assert.match(row.secondary, /Prop Firm/)
    assert.equal(row.secondary.includes("Linked account"), false)

    const linked = buildExpenseHistoryLineMeta(
      expense({ accountId: "acct-1" }),
      "Funded 50K"
    )
    assert.match(linked.secondary, /Funded 50K/)
  })

  it("maps net cents to semantic tone", () => {
    assert.equal(expenseTrackerNetTone(100), "positive")
    assert.equal(expenseTrackerNetTone(-1), "negative")
    assert.equal(expenseTrackerNetTone(0), "neutral")
  })

  it("scales bar height with a floor for small values", () => {
    assert.equal(expenseTrackerBarHeight(0, 100), "0px")
    assert.equal(expenseTrackerBarHeight(50, 100), `${Math.max(4, Math.round(56))}px`)
  })

  it("demo bundle produces expandable expenses for preview", () => {
    const bundle = buildDemoExpenseTrackerBundle("2026-12-02")
    assert.ok(bundle.expenses.length >= 6)
    assert.ok(bundle.payoutItems.length >= 1)
    assert.equal(bundle.reservePercent, 25)
  })

  it("expense tracker page content exposes V2 canvas marker", () => {
    const source = readFileSync(
      new URL("../app/components/propFirmExpenses/PropFirmExpensesPageContent.tsx", import.meta.url),
      "utf8"
    )
    assert.match(source, /data-tt-expense-tracker-v2/)
    assert.match(source, /tt-expense-v2-page/)
  })
})