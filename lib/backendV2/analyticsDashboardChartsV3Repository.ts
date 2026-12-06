import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeAnalyticsDashboardChartsV3,
  type AnalyticsDashboardChartsPresetMapWire,
} from "./analyticsDashboardV3Contracts.ts"
import {
  readDashboardChartsV3Cache,
  writeDashboardChartsV3Cache,
} from "./analyticsDashboardChartsV3Cache.ts"

const flights = new Map<string, Promise<AnalyticsDashboardChartsPresetMapWire>>()

export async function loadDashboardChartsV3(
  client: SupabaseClient,
  userId: string,
  input: {
    revision: number
    accountId?: string | null
    force?: boolean
  }
): Promise<AnalyticsDashboardChartsPresetMapWire> {
  if (!isBackendV2Enabled("dashboardAnalyticsV3")) {
    throw new Error("dashboardAnalyticsV3 flag OFF")
  }
  const scope = input.accountId?.trim() ? `acct:${input.accountId}` : "aggregate"
  const uid = userId.trim()
  const flightKey = `${uid}|${input.revision}|${scope}`

  if (!input.force) {
    const cached = readDashboardChartsV3Cache(uid, input.revision, scope)
    if (cached) return cached
    const inflight = flights.get(flightKey)
    if (inflight) return inflight
  }

  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })

  const flight = (async () => {
    const rpcName = input.accountId
      ? BackendV2RpcNames.analyticsDashboardAccountChartsV3
      : BackendV2RpcNames.analyticsDashboardAggregateChartsV3
    const value = await rpc.callKnown(rpcName, decodeAnalyticsDashboardChartsV3, {
      args: input.accountId ? { p_account_id: input.accountId } : undefined,
      flagName: "backendV2.dashboardAnalyticsV3",
      cacheMiss: true,
    })
    const presets = value.data.presets ?? {}
    writeDashboardChartsV3Cache(uid, input.revision, scope, presets)
    return presets
  })()

  flights.set(flightKey, flight)
  try {
    return await flight
  } finally {
    flights.delete(flightKey)
  }
}