import { describe, it } from "node:test"
import assert from "node:assert/strict"
import {
  buildJournalDetailExecutionMetrics,
  buildJournalDetailSummaryMetrics,
  isJournalTradeDetailOwner,
  journalDetailIdentityLine,
} from "./tradeDetailJournalPresentation.ts"
import { buildJournalRrPresentation } from "./tradesJournalCardPresentation.ts"

describe("tradeDetailJournalPresentation", () => {
  it("isJournalTradeDetailOwner matches user_id", () => {
    assert.equal(
      isJournalTradeDetailOwner("u1", { user_id: "u1" }),
      true
    )
    assert.equal(
      isJournalTradeDetailOwner("u1", { user_id: "u2" }),
      false
    )
  })

  it("summary metrics separate targeted and realized R:R", () => {
    const trade = {
      pnl: 120,
      contracts: 2,
      rr: 2,
      points: 4,
      entry_price: 100,
      exit_price: 104,
      entry_time: "2024-06-01T14:30:00Z",
      exit_time: "2024-06-01T15:00:00Z",
    }
    const metrics = buildJournalDetailSummaryMetrics(trade)
    const labels = metrics.map((m) => m.label)
    assert.ok(labels.includes("Targeted R:R"))
    assert.ok(labels.includes("Realized R:R"))
    const targeted = metrics.find((m) => m.id === "targeted-rr")
    assert.equal(targeted?.value, buildJournalRrPresentation(trade).targeted)
  })

  it("omits contracts row value substitution for missing pnl tone", () => {
    const metrics = buildJournalDetailSummaryMetrics({ contracts: 1 })
    const pnl = metrics.find((m) => m.id === "pnl")
    assert.equal(pnl?.value, "—")
    assert.equal(pnl?.tone, "neutral")
  })

  it("identity line uses journal side resolution", () => {
    const line = journalDetailIdentityLine(
      { ticker: "ES", direction: "long" },
      null
    )
    assert.equal(line.ticker, "ES")
    assert.equal(line.side, "Long")
  })

  it("execution metrics include entry and exit without inventing fees", () => {
    const rows = buildJournalDetailExecutionMetrics({
      entry_price: 4500,
      exit_price: 4510,
      entry_time: "2024-06-01T14:30:00Z",
      exit_time: "2024-06-01T15:00:00Z",
    })
    assert.equal(rows.find((r) => r.id === "entry")?.value, "$4,500.00")
    assert.equal(rows.find((r) => r.id === "fees"), undefined)
  })
})