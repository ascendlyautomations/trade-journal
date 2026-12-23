import type { TourRect } from "./geometry"
import type { ContextualTourTargetId } from "./types"
import { isDesktopSidebarTourTarget } from "./desktopNavTourTargets"
import { isMainTabTourTarget } from "./mainTabTourTargets"

export type TourPopoverPlacement = {
  top: number
  left: number
  width: number
}

const CARD_MAX_WIDTH = 360
const CARD_ESTIMATED_HEIGHT = 220
const GAP = 12
const VIEWPORT_MARGIN = 12
const MOBILE_TAB_BAR_CLEARANCE = 88

export function computeTourPopoverPlacement(
  target: TourRect | null,
  viewport: { width: number; height: number },
  options?: { targetId?: ContextualTourTargetId | null }
): TourPopoverPlacement {
  const width = Math.min(
    CARD_MAX_WIDTH,
    Math.max(280, viewport.width - VIEWPORT_MARGIN * 2)
  )

  if (!target) {
    const centeredTop = Math.max(
      VIEWPORT_MARGIN,
      (viewport.height - CARD_ESTIMATED_HEIGHT) / 2
    )
    return {
      width,
      left: Math.max(VIEWPORT_MARGIN, (viewport.width - width) / 2),
      top: centeredTop,
    }
  }

  const targetId = options?.targetId

  if (targetId != null && isDesktopSidebarTourTarget(targetId)) {
    if (viewport.width < 1024) {
      return {
        width,
        left: Math.max(VIEWPORT_MARGIN, (viewport.width - width) / 2),
        top:
          viewport.height -
          MOBILE_TAB_BAR_CLEARANCE -
          CARD_ESTIMATED_HEIGHT -
          VIEWPORT_MARGIN,
      }
    }
    const left = Math.min(
      Math.max(target.x + target.width + GAP, VIEWPORT_MARGIN + 248),
      viewport.width - width - VIEWPORT_MARGIN
    )
    const top = Math.max(
      VIEWPORT_MARGIN,
      Math.min(
        target.y,
        viewport.height - CARD_ESTIMATED_HEIGHT - VIEWPORT_MARGIN
      )
    )
    return { top, left, width }
  }

  const preferAbove =
    (targetId != null && isMainTabTourTarget(targetId)) ||
    target.y > viewport.height * 0.62

  let top = preferAbove
    ? target.y - CARD_ESTIMATED_HEIGHT - GAP
    : target.y + target.height + GAP
  if (top + CARD_ESTIMATED_HEIGHT > viewport.height - VIEWPORT_MARGIN) {
    top = target.y - CARD_ESTIMATED_HEIGHT - GAP
  }
  if (targetId != null && isMainTabTourTarget(targetId)) {
    const maxTop =
      viewport.height - MOBILE_TAB_BAR_CLEARANCE - CARD_ESTIMATED_HEIGHT - GAP
    top = Math.min(top, maxTop)
  }
  if (top < VIEWPORT_MARGIN) {
    top = Math.min(
      viewport.height - CARD_ESTIMATED_HEIGHT - VIEWPORT_MARGIN,
      target.y + target.height + GAP
    )
  }

  let left = target.x + target.width / 2 - width / 2
  left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(left, viewport.width - width - VIEWPORT_MARGIN)
  )

  return { top, left, width }
}

export function computeTourHighlightRect(
  target: TourRect | null,
  pad = 6
): TourRect | null {
  if (!target) return null
  return {
    x: target.x - pad,
    y: target.y - pad,
    width: target.width + pad * 2,
    height: target.height + pad * 2,
  }
}
