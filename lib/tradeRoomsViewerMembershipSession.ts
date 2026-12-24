/**
 * Shared viewer Trade Room membership list — one in-flight fetch per user,
 * persisted to `roomSessionCache`, broadcast to Messages + community UIs.
 */

import { fetchMemberRoomsForCommunity } from "@/lib/backendV2/tradeRoomsHomeMemberRooms"
import { isDemoUserId } from "@/lib/demo/constants"
import { fetchDemoMemberRooms } from "@/lib/demo/demoRooms"
import type { MemberRoomRow, MemberRoomsFetchResult } from "@/lib/memberRoomsSidebar"
import { readRoomSession, writeRoomSession } from "@/lib/roomSessionCache"
import type { SupabaseClient } from "@supabase/supabase-js"

export const TRADE_ROOMS_VIEWER_MEMBERSHIP_EVENT = "tt-trade-rooms-viewer-membership"

const memberRoomsRequestByUser = new Map<string, Promise<MemberRoomsFetchResult>>()

export function dispatchTradeRoomsViewerMembershipUpdated(userId: string) {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(TRADE_ROOMS_VIEWER_MEMBERSHIP_EVENT, {
      detail: { userId },
    }),
  )
}

export function readViewerMemberRoomsFromSession(userId: string): MemberRoomRow[] {
  const snapshot = readRoomSession(userId)
  return (snapshot?.rooms ?? []) as MemberRoomRow[]
}

export function applyViewerMemberRoomsFetch(
  userId: string,
  fetch: MemberRoomsFetchResult,
  previous: MemberRoomRow[],
): MemberRoomRow[] {
  const keepPrevious =
    previous.length > 0 &&
    (fetch.failed ||
      fetch.incomplete ||
      (fetch.rooms.length === 0 && fetch.membershipRowCount > 0))
  const next = keepPrevious ? previous : fetch.rooms

  if (!fetch.failed && !fetch.incomplete && fetch.rooms.length > 0) {
    const cached = readRoomSession(userId)
    writeRoomSession(userId, {
      rooms: next,
      sectionsByRoom: cached?.sectionsByRoom ?? {},
    })
    dispatchTradeRoomsViewerMembershipUpdated(userId)
  } else if (!fetch.failed && !fetch.incomplete && next.length > 0) {
    writeRoomSession(userId, { rooms: next })
    dispatchTradeRoomsViewerMembershipUpdated(userId)
  }

  return next
}

export async function fetchViewerMemberRoomsSession(
  supabase: SupabaseClient,
  userId: string,
  options?: { force?: boolean },
): Promise<MemberRoomsFetchResult> {
  if (isDemoUserId(userId)) {
    const rooms = fetchDemoMemberRooms(userId) as MemberRoomRow[]
    return {
      rooms,
      favoritedRoomIds: [],
      failed: false,
      incomplete: false,
      errorMessage: null,
      membershipRowCount: rooms.length,
    }
  }

  if (options?.force) {
    memberRoomsRequestByUser.delete(userId)
  }

  let pending = memberRoomsRequestByUser.get(userId)
  if (!pending) {
    pending = fetchMemberRoomsForCommunity(supabase, userId, {
      force: options?.force,
    }).finally(() => {
      memberRoomsRequestByUser.delete(userId)
    })
    memberRoomsRequestByUser.set(userId, pending)
  }

  return pending
}

export async function ensureViewerMemberRoomsSession(
  supabase: SupabaseClient,
  userId: string,
  options?: { force?: boolean },
): Promise<{
  rooms: MemberRoomRow[]
  fetch: MemberRoomsFetchResult
}> {
  const previous = readViewerMemberRoomsFromSession(userId)
  const fetch = await fetchViewerMemberRoomsSession(supabase, userId, options)
  const rooms = applyViewerMemberRoomsFetch(userId, fetch, previous)
  return { rooms, fetch }
}

export function invalidateViewerMemberRoomsRequest(userId: string) {
  memberRoomsRequestByUser.delete(userId)
}