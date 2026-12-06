import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeTradesListBootstrapV2,
  type TradesListBootstrapV2,
} from "./tradesListBootstrapV2Contracts.ts"

const flights = new Map<string, Promise<TradesListBootstrapV2>>()

export async function loadTradesListBootstrapV2(
  client: SupabaseClient,
  args: Record<string, unknown>,
  options?: { signal?: AbortSignal }
): Promise<TradesListBootstrapV2> {
  if (!isBackendV2Enabled("tradesList") || !isBackendV2Enabled("tradeJournalSummaryV2")) {
    throw new Error("tradesList V2 flags OFF")
  }

  const key = JSON.stringify(args)
  const inflight = flights.get(key)
  if (inflight) return inflight

  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })

  const flight = rpc
    .callKnown(
      BackendV2RpcNames.tradesListV2,
      decodeTradesListBootstrapV2,
      {
        args,
        signal: options?.signal,
        flagName: "backendV2.tradesList",
        cacheMiss: true,
      }
    )
    .finally(() => {
      flights.delete(key)
    })

  flights.set(key, flight)
  return flight
}