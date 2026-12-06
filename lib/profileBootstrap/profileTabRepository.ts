import type { SupabaseClient } from "@supabase/supabase-js"
import { isBackendV2Enabled } from "@/lib/backendV2/flags"
import {
  BackendV2RpcClient,
  createSupabaseBackendV2Transport,
} from "@/lib/backendV2/rpcClient.ts"
import { BackendV2RpcNames } from "@/lib/backendV2/versioning.ts"
import type { ProfileTabBootstrapV1 } from "@/lib/backendV2/contracts.ts"
import { decodeProfileTabBootstrapV2 } from "../trade/tradeSummaryV2Contract.ts"
import { applyProfileBootstrapEngagement } from "./profileBootstrapRepository.ts"
import { writeTradeSocial } from "../tradeSocialCache.ts"
import { sanitizeTradesForViewer } from "../publicAccountPrivacy.ts"

export const PROFILE_TAB_DEFAULT_LIMIT = 8

export type ProfileTabKind = "trades" | "posts" | "reels" | "achievements"

export type ProfileTabPageResult<T = Record<string, unknown>> = {
  items: T[]
  hasMore: boolean
  nextCursor: string | null
}

function rpcNameForTab(
  tab: ProfileTabKind,
  tradesV2: boolean
): string {
  if (tab === "trades" && tradesV2) {
    return BackendV2RpcNames.profileTabTradesV2
  }
  switch (tab) {
    case "trades":
      return BackendV2RpcNames.profileTabTrades
    case "posts":
      return BackendV2RpcNames.profileTabPosts
    case "reels":
      return BackendV2RpcNames.profileTabReels
    case "achievements":
      return BackendV2RpcNames.profileTabAchievements
  }
}

function decodeProfileTabBootstrapV1(raw: unknown): ProfileTabBootstrapV1 {
  if (!raw || typeof raw !== "object") {
    throw new Error("ProfileTabBootstrapV1: invalid payload")
  }
  const envelope = raw as ProfileTabBootstrapV1
  if (!envelope.meta || !envelope.data) {
    throw new Error("ProfileTabBootstrapV1: missing envelope")
  }
  return envelope
}

function engagementToTradeSocial(
  engagement: Record<string, Record<string, unknown>> | null | undefined
): void {
  if (!engagement) return
  const shaped: Record<
    string,
    { like_count: number; liked_by_me: boolean; comment_count: number }
  > = {}
  for (const [id, snap] of Object.entries(engagement)) {
    shaped[id] = {
      like_count: Number(snap.like_count) || 0,
      liked_by_me:
        snap.liked_by_viewer === true || snap.liked_by_me === true,
      comment_count: Number(snap.comment_count) || 0,
    }
  }
  applyProfileBootstrapEngagement(shaped)
  for (const [tradeId, row] of Object.entries(shaped)) {
    writeTradeSocial(tradeId, {
      likes: row.like_count,
      liked: row.liked_by_me,
      commentCount: row.comment_count,
      comments: [],
    })
  }
}

export async function loadProfileTabPage(
  client: SupabaseClient,
  params: {
    tab: ProfileTabKind
    profileId: string
    cursor?: string | null
    limit?: number
    isOwner?: boolean
  }
): Promise<ProfileTabPageResult> {
  const limit = params.limit ?? PROFILE_TAB_DEFAULT_LIMIT
  const tradesV2 =
    params.tab === "trades" && isBackendV2Enabled("tradeJournalSummaryV2")
  const rpcName = rpcNameForTab(params.tab, tradesV2)
  const transport = createSupabaseBackendV2Transport(client)
  const rpc = new BackendV2RpcClient({ transport })
  const args: Record<string, unknown> = {
    p_profile_id: params.profileId,
    p_limit: limit,
  }
  if (params.cursor) args.p_cursor = params.cursor

  let items: Record<string, unknown>[] = []
  let nextCursor: string | null = null

  if (tradesV2) {
    const v2 = await rpc.call(rpcName, decodeProfileTabBootstrapV2, {
      args,
      flagName: "backendV2.tradeJournalSummaryV2",
      cacheMiss: true,
    })
    engagementToTradeSocial(v2.data.engagement)
    items = v2.data.items as Record<string, unknown>[]
    const nextRaw = v2.data.next_cursor
    nextCursor =
      typeof nextRaw === "string" && nextRaw.trim() ? nextRaw.trim() : null
  } else {
    const bootstrap = await rpc.call(
      rpcName,
      decodeProfileTabBootstrapV1,
      {
        args,
        flagName: "backendV2.profile",
        cacheMiss: true,
      }
    )
    engagementToTradeSocial(bootstrap.data.engagement)
    items = bootstrap.data.items ?? []
    const nextRaw = bootstrap.data.next_cursor
    nextCursor =
      typeof nextRaw === "string" && nextRaw.trim() ? nextRaw.trim() : null
  }
  if (params.tab === "trades") {
    items = sanitizeTradesForViewer(items, {
      isOwner: params.isOwner === true,
    }) as Record<string, unknown>[]
  }

  return {
    items,
    hasMore: nextCursor != null,
    nextCursor,
  }
}

export function profileTabRpcEligible(): boolean {
  return isBackendV2Enabled("profile")
}