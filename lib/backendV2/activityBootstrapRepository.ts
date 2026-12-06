/**
 * Activity / notifications bootstrap — `rpc_v1_activity_bootstrap`.
 * Does not own global notification realtime or badge stores (integration handoff).
 */

import type { SupabaseClient } from "@supabase/supabase-js"
import {
  decodeActivityBootstrapV1,
  type ActivityBootstrapV1,
} from "./contracts.ts"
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
  activityBootstrapFilterCacheKey,
  ACTIVITY_FILTER_ALL,
  type ActivityNotificationListFilter,
} from "./activityBootstrapFilters.ts"
import {
  activityBootstrapCacheKey,
  readActivityBootstrapCache,
  writeActivityBootstrapCache,
} from "./activityBootstrapCache.ts"
import {
  beginActivityBootstrapFlight,
  getActivityBootstrapFlight,
} from "./activityBootstrapSingleFlight.ts"
import {
  isBackendV2AuthorizationError,
  isRoomBootstrapTransientError,
} from "./roomRpcCompat.ts"
import { BackendV2RpcError } from "./rpcClient.ts"

export const ACTIVITY_BOOTSTRAP_DEFAULT_LIMIT = 40
/** Web legacy notifications route cap (pre-bootstrap). */
export const ACTIVITY_LEGACY_WEB_CAP = 200

export type ActivityBootstrapInput = {
  cursor?: string | null
  limit?: number
  filter?: ActivityNotificationListFilter
  force?: boolean
}

export type ActivityBootstrapLoadResult = {
  bootstrap: ActivityBootstrapV1
  source: "rpc" | "legacy" | "cache"
  rpcRequestCount: number
  durationMs: number
  payloadBytes: number
  cacheHit: boolean
}

export class ActivityBootstrapLoadError extends Error {
  readonly causeError: unknown
  constructor(message: string, causeError?: unknown) {
    super(message)
    this.name = "ActivityBootstrapLoadError"
    this.causeError = causeError
  }
}

function isActivityRpcUnavailable(err: unknown): boolean {
  if (!(err instanceof BackendV2RpcError)) return false
  const msg = `${err.message} ${String(err.causeError ?? "")}`.toLowerCase()
  return (
    msg.includes("rpc_v1_activity_bootstrap") &&
    (msg.includes("could not find") ||
      msg.includes("does not exist") ||
      msg.includes("function"))
  )
}

async function loadActivityBootstrapLegacy(
  client: SupabaseClient,
  userId: string,
  limit: number
): Promise<ActivityBootstrapV1> {
  const capped = Math.max(1, Math.min(limit, ACTIVITY_LEGACY_WEB_CAP))
  const { data, error } = await client
    .from("notifications")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(capped)
  if (error) throw error

  const rows = data ?? []
  const unreadTotal = rows.filter((r) => r.read_at == null).length

  return decodeActivityBootstrapV1({
    meta: {
      contract_version: "v1",
      server_time: new Date().toISOString(),
      viewer_id: userId,
    },
    data: {
      notifications: rows,
      actors: {},
      follow_requests: [],
      unread_total: unreadTotal,
      next_cursor: null,
    },
  })
}

export async function loadActivityBootstrapForUser(
  client: SupabaseClient,
  userId: string,
  input: ActivityBootstrapInput = {}
): Promise<ActivityBootstrapLoadResult> {
  const uid = userId.trim()
  if (!uid) throw new Error("loadActivityBootstrapForUser requires userId")

  const filter = input.filter ?? ACTIVITY_FILTER_ALL
  const filterKey = activityBootstrapFilterCacheKey(filter)
  const limit = Math.max(
    1,
    Math.min(input.limit ?? ACTIVITY_BOOTSTRAP_DEFAULT_LIMIT, 100)
  )

  const key = activityBootstrapCacheKey({
    userId: uid,
    cursor: input.cursor,
    filterKey,
  })

  if (!input.force) {
    const cached = readActivityBootstrapCache(key)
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
    const inflight = getActivityBootstrapFlight<ActivityBootstrapLoadResult>(key)
    if (inflight) return inflight
  }

  return beginActivityBootstrapFlight(key, uid, async () => {
    const runLegacy = async (): Promise<ActivityBootstrapLoadResult> => {
      const { value: bootstrap, ms } = await measureAsync(() =>
        loadActivityBootstrapLegacy(client, uid, limit)
      )
      writeActivityBootstrapCache(key, uid, bootstrap)
      const payloadBytes = utf8ByteLength(JSON.stringify(bootstrap))
      recordBackendV2Telemetry({
        rpcName: "legacy_activity_notifications_select",
        success: true,
        executionMs: ms,
        decodeMs: null,
        payloadBytes,
        cacheHit: null,
        cacheMiss: true,
        errorCode: null,
        flagName: "backendV2.activity",
      })
      return {
        bootstrap,
        source: "legacy",
        rpcRequestCount: 1,
        durationMs: ms,
        payloadBytes,
        cacheHit: false,
      }
    }

    if (!isBackendV2Enabled("activity")) {
      return runLegacy()
    }

    const rpcClient = new BackendV2RpcClient({
      transport: createSupabaseBackendV2Transport(client),
    })

    try {
      const { value: bootstrap, ms } = await measureAsync(async () =>
        rpcClient.callKnown(
          BackendV2RpcNames.activity,
          decodeActivityBootstrapV1,
          {
            args: {
              p_limit: limit,
              p_cursor: input.cursor ?? null,
              p_types: filter.types?.length ? filter.types : null,
              p_created_after: filter.createdAfter ?? null,
              p_created_before: filter.createdBefore ?? null,
              p_achievement_posts_only: filter.achievementPostsOnly === true,
              p_exclude_achievement_posts:
                filter.excludeAchievementPosts === true,
            },
            flagName: "backendV2.activity",
            cacheMiss: true,
          }
        )
      )

      writeActivityBootstrapCache(key, uid, bootstrap)
      const payloadBytes = utf8ByteLength(JSON.stringify(bootstrap))
      recordBackendV2Telemetry({
        rpcName: BackendV2RpcNames.activity,
        success: true,
        executionMs: ms,
        decodeMs: null,
        payloadBytes,
        cacheHit: null,
        cacheMiss: true,
        errorCode: null,
        flagName: "backendV2.activity",
      })

      return {
        bootstrap,
        source: "rpc",
        rpcRequestCount: 1,
        durationMs: ms,
        payloadBytes,
        cacheHit: false,
      }
    } catch (err) {
      if (isBackendV2AuthorizationError(err)) throw err
      if (isRoomBootstrapTransientError(err)) {
        throw new ActivityBootstrapLoadError(
          "Activity bootstrap temporarily unavailable",
          err
        )
      }
      if (isActivityRpcUnavailable(err)) {
        return runLegacy()
      }
      throw err
    }
  })
}

export { clearActivityBootstrapCache } from "./activityBootstrapCache.ts"