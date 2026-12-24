"use client"

import { useCallback, useEffect, useState } from "react"
import type { MemberRoomRow } from "@/lib/memberRoomsSidebar"
import { roomsIncludeViewerOwnership } from "@/lib/tradeRoomViewerOwnership"
import {
  ensureViewerMemberRoomsSession,
  readViewerMemberRoomsFromSession,
  TRADE_ROOMS_VIEWER_MEMBERSHIP_EVENT,
} from "@/lib/tradeRoomsViewerMembershipSession"
import { supabase } from "@/lib/supabaseClient"

export function useTradeRoomsViewerMembership(userId: string | null | undefined) {
  const [rooms, setRooms] = useState<MemberRoomRow[]>(() =>
    userId ? readViewerMemberRoomsFromSession(userId) : [],
  )
  const [loading, setLoading] = useState(() => Boolean(userId))
  const [error, setError] = useState<string | null>(null)

  const syncFromSession = useCallback(
    (uid: string) => {
      setRooms(readViewerMemberRoomsFromSession(uid))
    },
    [],
  )

  useEffect(() => {
    if (!userId) {
      setRooms([])
      setLoading(false)
      setError(null)
      return
    }

    const cached = readViewerMemberRoomsFromSession(userId)
    if (cached.length > 0) {
      setRooms(cached)
    }
    setLoading(true)

    let cancelled = false
    void ensureViewerMemberRoomsSession(supabase, userId).then(({ rooms: next, fetch }) => {
      if (cancelled) return
      setRooms(next)
      setError(
        fetch.failed || fetch.incomplete
          ? fetch.errorMessage ?? "Could not load your Trade Rooms."
          : null,
      )
      setLoading(false)
    })

    const onMembershipEvent = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string }>).detail
      if (detail?.userId === userId) {
        syncFromSession(userId)
      }
    }

    window.addEventListener(TRADE_ROOMS_VIEWER_MEMBERSHIP_EVENT, onMembershipEvent)
    return () => {
      cancelled = true
      window.removeEventListener(TRADE_ROOMS_VIEWER_MEMBERSHIP_EVENT, onMembershipEvent)
    }
  }, [userId, syncFromSession])

  const viewerOwnsRoom = roomsIncludeViewerOwnership(rooms, userId ?? null)

  return { rooms, loading, error, viewerOwnsRoom }
}