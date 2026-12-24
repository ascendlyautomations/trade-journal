import type { FeedEngagementSurface } from "@/lib/feedEngagementPresentation"
import { feedEngagementSurfaceForWeb } from "@/lib/feedEngagementPresentation"

/** Bounded media slot in split detail modals (image / clip). */
export const DETAIL_MODAL_MEDIA_SLOT_CLASS = "tt-social-detail-modal-media"

/** Left column: media + actions stack padding/gap. */
export const DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS =
  "tt-social-detail-modal-media-stack flex min-w-0 flex-col gap-0"

/** Caption, trade stats, achievement copy — directly under media in the left column. */
export const DETAIL_MODAL_MEDIA_DETAILS_CLASS =
  "tt-social-detail-modal-media-details shrink-0 border-b border-[color:var(--tt-border)] px-4 py-3 text-sm"

/** Wrapper under media in left column / mobile media stack. */
export const DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS =
  "tt-social-detail-modal-engagement tt-feed-v2-detail-engagement-wrap shrink-0 border-b border-[color:var(--tt-border)] px-4 py-1"

/** Engagement row in the right panel when media sits in the left column. */
export const DETAIL_MODAL_PANEL_ENGAGEMENT_CLASS =
  "tt-feed-v2-detail-engagement-wrap tt-social-detail-modal-engagement shrink-0 border-b border-[color:var(--tt-border)] px-4 py-0.5"

/** Feed-style engagement chrome for all social detail popups (incl. profile / explore). */
export function socialDetailEngagementSurface(
  isNativeIos: boolean
): FeedEngagementSurface {
  return feedEngagementSurfaceForWeb(isNativeIos)
}

/** Meta / stats block directly under the engagement row in detail popups. */
export const DETAIL_MODAL_COLLAPSIBLE_META_CLASS =
  "border-b border-[color:var(--tt-border)] px-4 py-1 text-sm"

/** Main feed card: like / comment / share / vault under media. */
export const FEED_CARD_ENGAGEMENT_ROW_CLASS =
  "border-t border-[color:var(--tt-border)] px-4 py-1"

/** @deprecated Use DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS */
export const DETAIL_MODAL_MEDIA_ACTIONS_CLASS =
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS

/** Right-column engagement when media lives in the left column (mobile comment focus hides media stack). */
export function detailModalEngagementInPanel(
  hasMedia: boolean,
  commentsFocused: boolean,
  isMobile: boolean
): boolean {
  if (!isMobile) return false
  if (!hasMedia) return true
  return commentsFocused
}

/** Desktop: details + engagement in left column; mobile: collapsible stack in right panel. */
export function detailModalMetaInLeftColumn(
  _hasMedia: boolean,
  isMobile: boolean
): boolean {
  return !isMobile
}