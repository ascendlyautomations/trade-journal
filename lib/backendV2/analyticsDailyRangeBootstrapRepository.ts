import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import {
  decodeAnalyticsDailyRangeBootstrapV1,
  flexNum,
  type AnalyticsDailyRangeBootstrapV1,
} from "./analyticsDashboardV3Contracts.ts"
import {
  analyticsDailyRangeCacheKey,
  readAnalyticsDailyRangeCache,
  writeAnalyticsDailyRangeCache,
} from "./analyticsDailyRangeCache.ts"

const flights = new Map<string, Promise<AnalyticsDailyRangeBootstrapV1>>()

export async function loadAnalyticsDailyRangeBootstrap(
  client: SupabaseClient,
  userId: string,
  args: {
    start: string
    end: string
    accountId?: string
    mode?: string
    force?: boolean
  }
): Promise<AnalyticsDailyRangeBootstrapV1> {
  const journalDailyRangeEnabled =
    isBackendV2Enabled("calendarAnalyticsV2") ||
    isBackendV2Enabled("dashboardAnalyticsV3")
  if (!journalDailyRangeEnabled) {
    throw new Error("calendarAnalyticsV2 and dashboardAnalyticsV3 flags OFF")
  }
  const uid = userId.trim()
  const flightKey = analyticsDailyRangeCacheKey({
    userId: uid,
    start: args.start,
    end: args.end,
    accountId: args.accountId,
    mode: args.mode,
  })

  if (!args.force) {
    const cached = readAnalyticsDailyRangeCache(flightKey)
    if (cached) return cached
    const inflight = flights.get(flightKey)
    if (inflight) return inflight
  }

  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })

  const flight = (async () => {
    const value = await rpc.callKnown(
      BackendV2RpcNames.analyticsDailyRangeBootstrap,
      decodeAnalyticsDailyRangeBootstrapV1,
      {
        args: {
          p_start: args.start,
          p_end: args.end,
          ...(args.accountId ? { p_account_id: args.accountId } : {}),
          ...(args.mode ? { p_mode: args.mode } : {}),
        },
        flagName: isBackendV2Enabled("calendarAnalyticsV2")
          ? "backendV2.calendarAnalyticsV2"
          : "backendV2.dashboardAnalyticsV3",
        cacheMiss: true,
      }
    )
    const rev = flexNum(value.revision)
    const cacheKey = analyticsDailyRangeCacheKey({
      userId: uid,
      start: args.start,
      end: args.end,
      accountId: args.accountId,
      mode: args.mode,
      revision: rev != null ? Math.trunc(rev) : undefined,
    })
    writeAnalyticsDailyRangeCache(cacheKey, value)
    return value
  })()

  flights.set(flightKey, flight)
  try {
    return await flight
  } finally {
    flights.delete(flightKey)
  }
}