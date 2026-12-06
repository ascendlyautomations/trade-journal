/**
 * Trade Rooms home discovery — `rpc_v1_trade_rooms_home_bootstrap` (iOS parity).
 * Gated by `backendV2.rooms` until a dedicated home flag is approved.
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import {
  measureAsync,
  recordBackendV2Telemetry,
  utf8ByteLength,
} from "./telemetry.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeTradeRoomsHomeBootstrapV1,
  type TradeRoomDiscoveryScope,
  type TradeRoomsHomeBootstrapV1,
} from "./tradeRoomsHomeContracts.ts"
import {
  readTradeRoomsHomeBootstrapCache,
  tradeRoomsHomeBootstrapCacheKey,
  writeTradeRoomsHomeBootstrapCache,
} from "./tradeRoomsHomeBootstrapCache.ts"
import {
  beginTradeRoomsHomeBootstrapFlight,
  getTradeRoomsHomeBootstrapFlight,
} from "./tradeRoomsHomeBootstrapSingleFlight.ts"
import {
  isTradeRoomsHomeRpcUnavailable,
  isTradeRoomsHomeTransientError,
} from "./tradeRoomsHomeRpcCompat.ts"

export const TRADE_ROOMS_HOME_DEFAULT_LIMIT = 20

export type TradeRoomsHomeBootstrapInput = {
  scope?: TradeRoomDiscoveryScope
  limit?: number
  suggestedCursor?: string | null
  popularCursor?: string | null
  category?: string | null
  force?: boolean
}

export type TradeRoomsHomeBootstrapLoadResult = {
  bootstrap: TradeRoomsHomeBootstrapV1
  source: "rpc" | "cache"
  rpcRequestCount: number
  durationMs: number
  payloadBytes: number
  cacheHit: boolean
}

export class TradeRoomsHomeBootstrapLoadError extends Error {
  readonly causeError: unknown
  constructor(message: string, causeError?: unknown) {
    super(message)
    this.name = "TradeRoomsHomeBootstrapLoadError"
    this.causeError = causeError
  }
}

export async function loadTradeRoomsHomeBootstrapForUser(
  client: SupabaseClient,
  userId: string,
  input: TradeRoomsHomeBootstrapInput = {}
): Promise<TradeRoomsHomeBootstrapLoadResult> {
  const uid = userId.trim()
  if (!uid) throw new Error("loadTradeRoomsHomeBootstrapForUser requires userId")

  const scope = input.scope ?? "all"
  const limit = Math.max(1, Math.min(input.limit ?? TRADE_ROOMS_HOME_DEFAULT_LIMIT, 50))

  const key = tradeRoomsHomeBootstrapCacheKey({
    userId: uid,
    scope,
    category: input.category,
    suggestedCursor: input.suggestedCursor,
    popularCursor: input.popularCursor,
  })

  if (!input.force) {
    const cached = readTradeRoomsHomeBootstrapCache(key)
    if (cached) {
      return {
        bootstrap: cached,
        source: "cache",
        rpcRequestCount: 0,
        durationMs: 0,
        payloadBytes: 0,
        cacheHit: true,
      }
    }
    const inflight = getTradeRoomsHomeBootstrapFlight<TradeRoomsHomeBootstrapLoadResult>(
      key
    )
    if (inflight) return inflight
  }

  return beginTradeRoomsHomeBootstrapFlight(key, uid, async () => {
    if (!isBackendV2Enabled("rooms")) {
      throw new TradeRoomsHomeBootstrapLoadError("trade_rooms_home_requires_rooms_flag")
    }

    const rpcClient = new BackendV2RpcClient({
      transport: createSupabaseBackendV2Transport(client),
    })

    try {
      const { value: bootstrap, ms } = await measureAsync(async () =>
        rpcClient.callKnown(
          BackendV2RpcNames.tradeRoomsHome,
          decodeTradeRoomsHomeBootstrapV1,
          {
            args: {
              p_limit: limit,
              p_scope: scope,
              p_suggested_cursor: input.suggestedCursor ?? null,
              p_popular_cursor: input.popularCursor ?? null,
              p_category: input.category ?? null,
            },
            flagName: "backendV2.rooms",
            cacheMiss: true,
          }
        )
      )

      writeTradeRoomsHomeBootstrapCache(key, uid, bootstrap)
      const payloadBytes = utf8ByteLength(JSON.stringify(bootstrap))
      recordBackendV2Telemetry({
        rpcName: BackendV2RpcNames.tradeRoomsHome,
        success: true,
        executionMs: ms,
        decodeMs: null,
        payloadBytes,
        cacheHit: null,
        cacheMiss: true,
        errorCode: null,
        flagName: "backendV2.rooms",
      })

      return {
        bootstrap,
        source: "rpc" as const,
        rpcRequestCount: 1,
        durationMs: ms,
        payloadBytes,
        cacheHit: false,
      }
    } catch (err) {
      if (isTradeRoomsHomeTransientError(err)) {
        throw new TradeRoomsHomeBootstrapLoadError(
          "Trade Rooms home bootstrap temporarily unavailable",
          err
        )
      }
      if (isTradeRoomsHomeRpcUnavailable(err)) {
        throw new TradeRoomsHomeBootstrapLoadError(
          "trade_rooms_home_rpc_unavailable",
          err
        )
      }
      throw err
    }
  })
}

export { clearTradeRoomsHomeBootstrapCache } from "./tradeRoomsHomeBootstrapCache.ts"