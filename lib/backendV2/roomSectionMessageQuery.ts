/**
 * Shared Trade Room channel filters for PostgREST room_messages queries.
 * Parity with web `applySectionFiltersToQuery` and room bootstrap legacy loader.
 */

export type RoomSectionRef = { id: string; name?: string | null }

export const DEFAULT_ROOM_MESSAGE_PAGE_SIZE = 25

export function buildRoomMessagesCacheKey(
  roomId: string,
  sectionsList: RoomSectionRef[],
  activeSectionId: string | null
): string {
  const sectionSig = sectionsList.map((s) => String(s.id)).join(",")
  return `${roomId}::${activeSectionId ?? "null"}::${sectionSig}`
}

export function roomMessageMatchesSectionFilter(
  row: { section_id?: string | null },
  sectionsList: RoomSectionRef[],
  filter: { len: number; id: string | null }
): boolean {
  if (filter.len > 0 && filter.id) {
    const sec = sectionsList.find((s) => s.id === filter.id)
    const nameLower = String(sec?.name ?? "").trim().toLowerCase()
    const generalMerge =
      nameLower === "general" &&
      (row.section_id === filter.id || row.section_id == null)
    const strictMatch = nameLower !== "general" && row.section_id === filter.id
    return generalMerge || strictMatch
  }
  if (filter.len > 0 && !filter.id && row.section_id != null) {
    return false
  }
  return true
}

export function applyRoomSectionMessageFilter<
  T extends { eq: Function; or: Function; is: Function },
>(
  q: T,
  roomId: string,
  sectionsList: RoomSectionRef[],
  activeSectionId: string | null
): T {
  let next = q.eq("room_id", roomId) as T
  if (sectionsList.length === 0) return next

  if (activeSectionId) {
    const sec = sectionsList.find((s) => s.id === activeSectionId)
    const nameLower = String(sec?.name ?? "").trim().toLowerCase()
    if (nameLower === "general") {
      next = next.or(
        `section_id.eq.${activeSectionId},section_id.is.null`
      ) as T
    } else {
      next = next.eq("section_id", activeSectionId) as T
    }
  } else {
    next = next.is("section_id", null) as T
  }
  return next
}

export function buildOlderRoomMessagesOrFilter(oldest: {
  created_at: string
  id: string
}): string {
  return `created_at.lt.${oldest.created_at},and(created_at.eq.${oldest.created_at},id.lt.${oldest.id})`
}