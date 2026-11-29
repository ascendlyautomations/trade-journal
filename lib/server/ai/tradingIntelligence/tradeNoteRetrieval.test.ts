import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  formatRelevantTradeNotes,
  shouldIncludeTradeNotesModule,
} from "./tradeNoteRetrieval"
import type { TradingIntelligenceBundle } from "./types"

describe("tradeNoteRetrieval", () => {
  it("detects note intent without exact keyword notes", () => {
    assert.ok(
      shouldIncludeTradeNotesModule(
        "What recurring themes do I write after revenge trades?",
        ""
      )
    )
  })

  it("ranks notes matching question terms", () => {
    const bundle = {
      rawTrades: [
        {
          id: "1",
          ticker: "NQ",
          notes: "Revenge trade after two losses",
        },
        { id: "2", ticker: "ES", notes: "Calm execution plan followed" },
      ],
    } as unknown as TradingIntelligenceBundle
    const block = formatRelevantTradeNotes(bundle, {
      userQuestion: "revenge patterns in my journal",
      limit: 5,
    })
    assert.match(block, /Revenge trade/)
    assert.doesNotMatch(block, /Calm execution/)
  })
})