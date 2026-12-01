import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  buildJournalRrPresentation,
  journalExecutionTimingLine,
  journalRealizedRrLabel,
  journalTargetedRrLabel,
  resolveJournalTradeSide,
} from "./tradesJournalCardPresentation.ts"

describe("tradesJournalCardPresentation", () => {
  it("resolves trade side from direction", () => {
    assert.equal(resolveJournalTradeSide({ direction: "short" }), "Short")
  })

  it("formats targeted R:R separately from realized", () => {
    const trade = {
      rr: 2.5,
      realized_rr: 1.2,
      points: 50,
      entry_price: 100,
      exit_price: 102,
      direction: "Long",
    }
    assert.equal(journalTargetedRrLabel(trade), "1:2.5")
    assert.equal(journalRealizedRrLabel(trade), "1.2")
    const presentation = buildJournalRrPresentation(trade)
    assert.equal(presentation.targeted, "1:2.5")
    assert.equal(presentation.realized, "1.2")
    assert.notEqual(presentation.targeted, presentation.realized)
  })

  it("does not substitute targeted for missing realized on manual trades", () => {
    const trade = { rr: 2, import_source: "manual" }
    assert.equal(journalTargetedRrLabel(trade), "1:2")
    assert.equal(journalRealizedRrLabel(trade), null)
  })

  it("joins entry, exit and hold on one timing line", () => {
    const line = journalExecutionTimingLine({
      entry_time: "2026-11-17T07:32:00Z",
      exit_time: "2026-11-17T08:36:00Z",
      duration_text: "1h 4m",
    })
    assert.match(line ?? "", /–/)
    assert.match(line ?? "", /\(1h 4m\)/)
  })
})