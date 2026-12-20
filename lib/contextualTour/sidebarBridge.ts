import type { ContextualTourTargetId } from "./types"

export const CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT =
  "tt-contextual-tour-sidebar-prepare"

export type ContextualTourSidebarPrepareDetail = {
  target: ContextualTourTargetId
}

export function dispatchContextualTourSidebarPrepare(
  target: ContextualTourTargetId
): void {
  if (typeof window === "undefined") return
  window.dispatchEvent(
    new CustomEvent(CONTEXTUAL_TOUR_SIDEBAR_PREPARE_EVENT, {
      detail: { target } satisfies ContextualTourSidebarPrepareDetail,
    })
  )
}