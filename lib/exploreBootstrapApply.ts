import type { ExploreBootstrapV1 } from "./backendV2/contracts.ts"
import {
  exploreTradersNextCursor,
  mapExploreRoomWire,
  mapExploreTraderWire,
} from "./backendV2/exploreBootstrapRepository.ts"
import {
  enrichExploreProfilesWithSocialCounts,
  mergeExploreProfiles,
  tradeMetaPayloadFromActivityMeta,
  type ExploreProfile,
} from "./exploreDiscover.ts"
import type { PopularTradeRoom } from "./popularTradeRooms.ts"

export type AppliedExploreBootstrap = {
  profiles: ExploreProfile[]
  followingIds: string[]
  tradeMetaPayload: ReturnType<typeof tradeMetaPayloadFromActivityMeta>
  bootstrapRooms: PopularTradeRoom[]
  tradersNextCursor: string | null
}

export function applyExploreBootstrapV1(
  bootstrap: ExploreBootstrapV1
): AppliedExploreBootstrap {
  const traders = bootstrap.data.traders
    .map((row) => mapExploreTraderWire(row as Record<string, unknown>))
    .filter((p): p is ExploreProfile => p != null)
  const suggested = (bootstrap.data.suggested_traders ?? [])
    .map((row) => mapExploreTraderWire(row as Record<string, unknown>))
    .filter((p): p is ExploreProfile => p != null)
  const merged = mergeExploreProfiles(traders, suggested)
  const socialCounts = {
    followers: Object.fromEntries(
      Object.entries(bootstrap.data.social_counts).map(([id, c]) => [
        id,
        c.followers,
      ])
    ),
    following: Object.fromEntries(
      Object.entries(bootstrap.data.social_counts).map(([id, c]) => [
        id,
        c.following,
      ])
    ),
  }
  const profiles = enrichExploreProfilesWithSocialCounts(merged, socialCounts)
  const bootstrapRooms = bootstrap.data.rooms
    .map((row) => mapExploreRoomWire(row as Record<string, unknown>))
    .filter((r): r is PopularTradeRoom => r != null)

  return {
    profiles,
    followingIds: bootstrap.data.following_ids.map(String),
    tradeMetaPayload: tradeMetaPayloadFromActivityMeta(
      bootstrap.data.activity_meta
    ),
    bootstrapRooms,
    tradersNextCursor: exploreTradersNextCursor(bootstrap.data),
  }
}

/** Additional trader directory page (pagination). */
export function applyExploreBootstrapTraderPage(
  bootstrap: ExploreBootstrapV1
): {
  traders: ExploreProfile[]
  tradersNextCursor: string | null
  tradeMetaPayload: ReturnType<typeof tradeMetaPayloadFromActivityMeta>
} {
  const traders = bootstrap.data.traders
    .map((row) => mapExploreTraderWire(row as Record<string, unknown>))
    .filter((p): p is ExploreProfile => p != null)
  const socialCounts = {
    followers: Object.fromEntries(
      Object.entries(bootstrap.data.social_counts).map(([id, c]) => [
        id,
        c.followers,
      ])
    ),
    following: Object.fromEntries(
      Object.entries(bootstrap.data.social_counts).map(([id, c]) => [
        id,
        c.following,
      ])
    ),
  }
  return {
    traders: enrichExploreProfilesWithSocialCounts(traders, socialCounts),
    tradersNextCursor: exploreTradersNextCursor(bootstrap.data),
    tradeMetaPayload: tradeMetaPayloadFromActivityMeta(
      bootstrap.data.activity_meta
    ),
  }
}