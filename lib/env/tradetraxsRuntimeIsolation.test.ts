import assert from "node:assert/strict"
import { describe, it } from "node:test"
import {
  assertTradetraxsSupabaseProjectAllowed,
  extractSupabaseProjectRef,
  TradetraxsSupabaseIsolationError,
} from "./tradetraxsRuntimeIsolation.ts"

describe("tradetraxsRuntimeIsolation", () => {
  it("extracts project ref from Supabase URL", () => {
    assert.equal(
      extractSupabaseProjectRef("https://vasclfbyzwlhngbiwiaq.supabase.co"),
      "vasclfbyzwlhngbiwiaq"
    )
  })

  it("blocks production ref when TRADETRAXS_BLOCK_PRODUCTION_SUPABASE=1", () => {
  const prev = process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE
  const prevReq = process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF
  try {
    delete process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF
    process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE = "1"
    assert.throws(
      () =>
        assertTradetraxsSupabaseProjectAllowed(
          "https://fobudrkniacatvilbofw.supabase.co"
        ),
      TradetraxsSupabaseIsolationError
    )
  } finally {
    if (prev === undefined) delete process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE
    else process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE = prev
    if (prevReq === undefined)
      delete process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF
    else process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF = prevReq
  }
  })

  it("requires matching ref when NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF is set", () => {
    const prevReq = process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF
    const prevBlock = process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE
    try {
      delete process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE
      process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF =
        "vasclfbyzwlhngbiwiaq"
      assert.throws(
        () =>
          assertTradetraxsSupabaseProjectAllowed(
            "https://fobudrkniacatvilbofw.supabase.co"
          ),
        TradetraxsSupabaseIsolationError
      )
      assert.doesNotThrow(() =>
        assertTradetraxsSupabaseProjectAllowed(
          "https://vasclfbyzwlhngbiwiaq.supabase.co"
        )
      )
    } finally {
      if (prevReq === undefined)
        delete process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF
      else process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF = prevReq
      if (prevBlock === undefined) delete process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE
      else process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE = prevBlock
    }
  })
})