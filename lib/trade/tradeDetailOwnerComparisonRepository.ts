import type { SupabaseClient } from "@supabase/supabase-js"
import {
  decodeTradeDetailOwnerComparisonBootstrapV1,
  type TradeDetailOwnerComparisonBootstrapV1,
} from "./tradeDetailOwnerComparisonContracts.ts"

const flights = new Map<string, Promise<TradeDetailOwnerComparisonBootstrapV1>>()

export async function loadTradeDetailOwnerComparison(
  client: SupabaseClient,
  tradeId: string,
  options?: { force?: boolean; signal?: AbortSignal }
): Promise<TradeDetailOwnerComparisonBootstrapV1> {
  const id = tradeId.trim()
  if (!id) throw new Error("trade_id_required")

  if (!options?.force) {
    const inflight = flights.get(id)
    if (inflight) return inflight
  }

  const flight = (async () => {
    const builder = client.rpc("rpc_v1_trade_detail_owner_comparison", {
      p_trade_id: id,
    })
    if (options?.signal) {
      builder.abortSignal(options.signal)
    }
    const { data, error } = await builder
    if (error) throw new Error(error.message || "owner_comparison_failed")
    return decodeTradeDetailOwnerComparisonBootstrapV1(data)
  })().finally(() => {
    flights.delete(id)
  })

  flights.set(id, flight)
  return flight
}