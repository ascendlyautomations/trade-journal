import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeAnalyticsDashboardBootstrapV3,
  type AnalyticsDashboardBootstrapV3,
} from "./analyticsDashboardV3Contracts.ts"
import {
  invalidateAnalyticsDashboardV3Cache,
  readAnalyticsDashboardV3Cache,
  writeAnalyticsDashboardV3Cache,
} from "./analyticsDashboardV3Cache.ts"
import { measureAsync, recordBackendV2Telemetry, utf8ByteLength } from "./telemetry.ts"

const flights = new Map<string, Promise<AnalyticsDashboardBootstrapV3>>()

export async function loadAnalyticsDashboardBootstrapV3(
  client: SupabaseClient,
  userId: string,
  options?: { force?: boolean; caller?: string }
): Promise<{
  bootstrap: AnalyticsDashboardBootstrapV3
  cacheHit: boolean
  durationMs: number
  payloadBytes: number
}> {
  if (!isBackendV2Enabled("dashboardAnalyticsV3")) {
    throw new Error("dashboardAnalyticsV3 flag OFF")
  }
  const uid = userId.trim()
  if (!uid) throw new Error("userId required")

  if (!options?.force) {
    const cached = readAnalyticsDashboardV3Cache(uid)
    if (cached) {
      return {
        bootstrap: cached,
        cacheHit: true,
        durationMs: 0,
        payloadBytes: 0,
      }
    }
    const existing = flights.get(uid)
    if (existing) {
      const bootstrap = await existing
      return {
        bootstrap,
        cacheHit: true,
        durationMs: 0,
        payloadBytes: 0,
      }
    }
  } else {
    invalidateAnalyticsDashboardV3Cache(uid)
  }

  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })

  const flight = (async () => {
    const { value, ms } = await measureAsync(() =>
      rpc.callKnown(
        BackendV2RpcNames.analyticsDashboardBootstrapV3,
        decodeAnalyticsDashboardBootstrapV3,
        { flagName: "backendV2.dashboardAnalyticsV3", cacheMiss: true }
      )
    )
    writeAnalyticsDashboardV3Cache(uid, value)
    const payloadBytes = utf8ByteLength(JSON.stringify(value))
    recordBackendV2Telemetry({
      rpcName: BackendV2RpcNames.analyticsDashboardBootstrapV3,
      success: true,
      executionMs: ms,
      decodeMs: null,
      payloadBytes,
      cacheHit: false,
      cacheMiss: true,
      errorCode: null,
      flagName: "backendV2.dashboardAnalyticsV3",
    })
    return value
  })()

  flights.set(uid, flight)
  try {
    const bootstrap = await flight
    return {
      bootstrap,
      cacheHit: false,
      durationMs: 0,
      payloadBytes: utf8ByteLength(JSON.stringify(bootstrap)),
    }
  } finally {
    flights.delete(uid)
  }
}