"use client"

import CommunitySharePreviewPanel from "@/app/components/CommunitySharePreviewPanel"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import {
  useModalScrollLock,
  useStackedModalEscape,
} from "@/app/components/ui/modalLayout"
import { AUTH_MODAL_PANEL_BASE_CLASS } from "@/lib/authenticatedModalPanel"
import {
  OVERLAY_BODY_TEXT_SECONDARY,
  OVERLAY_SHEET_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY, UI_BUTTON_SECONDARY, UI_THEME_BACKDROP } from "@/lib/uiPrimitiveStyles"

type CommunitySharePreviewModalProps = {
  open: boolean
  onClose: () => void
  onPostTrade: () => void
  submitting?: boolean
  postTradeDisabled?: boolean
  title?: string
  subtitle?: string
  postTradeLabel?: string
  submittingLabel?: string
  post: Record<string, unknown> | null
  user: { id: string } | null
}

/**
 * Stacked above ScrollableModalShell (z-10050) / Quick Trade, below FeedbackModal (z-10060).
 * Escape / outside-click close only this layer — parent trade modals stay open underneath.
 */
export const COMMUNITY_SHARE_PREVIEW_Z_INDEX_CLASS = "z-[10055]"

export default function CommunitySharePreviewModal({
  open,
  onClose,
  onPostTrade,
  submitting = false,
  postTradeDisabled = false,
  title = "Preview Post",
  subtitle = "This is how your trade will appear in the feed.",
  postTradeLabel = "Post Trade",
  submittingLabel = "Saving…",
  post,
  user,
}: CommunitySharePreviewModalProps) {
  useModalScrollLock(open)
  useStackedModalEscape(open && !submitting, onClose)

  if (!open || !post) return null

  return (
    <div
      className={`fixed inset-0 ${COMMUNITY_SHARE_PREVIEW_Z_INDEX_CLASS} flex items-end justify-center bg-overlay p-3 sm:items-center sm:p-4 ${UI_THEME_BACKDROP}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="community-share-preview-title"
      onClick={() => {
        if (!submitting) onClose()
      }}
    >
      <div
        className={`tt-pres-overlay-panel flex max-h-[min(90dvh,calc(100dvh-2rem))] w-full max-w-lg flex-col overflow-hidden ${AUTH_MODAL_PANEL_BASE_CLASS}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[color:var(--tt-border)] px-4 py-3">
          <div className="min-w-0">
            <h2 id="community-share-preview-title" className={OVERLAY_SHEET_TITLE_CLASS}>
              {title}
            </h2>
            <p className={`text-xs ${OVERLAY_BODY_TEXT_SECONDARY}`}>{subtitle}</p>
          </div>
          <ModalCloseButton onClick={onClose} disabled={submitting} />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4">
          <CommunitySharePreviewPanel post={post} user={user} showHeading={false} />
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-3 sm:flex-row sm:justify-end sm:gap-3">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className={`${UI_BUTTON_SECONDARY} w-full px-4 py-2.5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto`}
          >
            Continue Editing
          </button>
          <button
            type="button"
            disabled={submitting || postTradeDisabled}
            onClick={onPostTrade}
            className={`${UI_BUTTON_PRIMARY} w-full px-4 py-2.5 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto`}
          >
            {submitting ? submittingLabel : postTradeLabel}
          </button>
        </div>
      </div>
    </div>
  )
}
