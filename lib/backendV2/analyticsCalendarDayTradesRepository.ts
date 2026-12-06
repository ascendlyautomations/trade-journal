import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "./flags.ts"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "./rpcClient.ts"
import { BackendV2RpcNames } from "./versioning.ts"
import { decodeAnalyticsCalendarDayTradesBootstrapV1 } from "./analyticsDashboardV3Contracts.ts"

export async function loadAnalyticsCalendarDayTrades(
  client: SupabaseClient,
  args: {
    calendarDay: string
    accountId?: string
    mode?: string
    signal?: AbortSignal
  }
): Promise<Array<Record<string, unknown>>> {
  if (!isBackendV2Enabled("calendarAnalyticsV2")) {
    throw new Error("calendarAnalyticsV2 flag OFF")
  }
  const rpc = new BackendV2RpcClient({
    transport: createSupabaseBackendV2Transport(client),
  })
  const value = await rpc.callKnown(
    BackendV2RpcNames.analyticsCalendarDayTrades,
    decodeAnalyticsCalendarDayTradesBootstrapV1,
    {
      args: {
        p_calendar_day: args.calendarDay,
        ...(args.accountId ? { p_account_id: args.accountId } : {}),
        ...(args.mode ? { p_mode: args.mode } : {}),
      },
      signal: args.signal,
      flagName: "backendV2.calendarAnalyticsV2",
      cacheMiss: true,
    }
  )
  return value.trades
}