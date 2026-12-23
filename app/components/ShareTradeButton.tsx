"use client"

import { useCallback, useId, useRef, useState } from "react"
import { createPortal } from "react-dom"
import TradeShareCard from "./TradeShareCard"
import ShareToConversationsModal from "./ShareToConversationsModal"
import {
  downloadTradeShareCardPng,
  TRADE_SHARE_EXPORT_WIDTH,
  tradeShareExportDomId,
} from "@/lib/tradeShareExport"
import { copyFeedDeepLinkToClipboard } from "@/lib/feedDeepLink"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import EngagementShareButton from "@/app/components/EngagementShareButton"
import ShareCopyLinkButton from "@/app/components/ShareCopyLinkButton"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useProGate } from "@/lib/useProGate"
import {
  OVERLAY_BACKDROP_SCRIM_CLASS,
  OVERLAY_MODAL_CENTER_CLASS,
  OVERLAY_PANEL_CLASS,
  OVERLAY_PANEL_TITLE_CLASS,
} from "@/lib/webAppearance/overlayPresentation"
import { UI_BUTTON_PRIMARY, UI_BUTTON_SECONDARY } from "@/lib/uiPrimitiveStyles"

export type ShareTradeButtonProps = {
  trade: any
  className?: string
  /** Compact 📤 icon for toolbar (between edit/delete); `engagement` matches feed detail modals. */
  variant?: "full" | "icon" | "engagement"
  /** Loaded by parent — used for affiliate code on export */
  profile?: { referral_code?: string | null } | null
  /**
   * `full` — open menu: download PNG + send in messages.
   * `message-only` — open conversation picker only (no download UI).
   */
  mode?: "full" | "message-only"
  /** When set, parent owns the send-to-DMs UI (no in-component picker). */
  onSendClick?: () => void
}

export default function ShareTradeButton({
  trade,
  className = "",
  variant = "full",
  profile = null,
  mode = "full",
  onSendClick,
}: ShareTradeButtonProps) {
  const { profile: userProfile } = useUserProfile()
  const { isPro, presentFeature, shouldGateFeature } = useProGate(userProfile)
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const [busy, setBusy] = useState(false)
  const [isOpen, setIsOpen] = useState(false)
  const [conversationOpen, setConversationOpen] = useState(false)
  const [exportCardMounted, setExportCardMounted] = useState(false)
  const lockRef = useRef(false)
  const instanceId = useId().replace(/:/g, "")
  const exportDomId = tradeShareExportDomId(trade, instanceId)
  const tradeIdForDm =
    trade?.id != null && String(trade.id).trim() !== ""
      ? String(trade.id)
      : null

  const handleDownload = useCallback(async () => {
    if (!isPro && shouldGateFeature(true)) {
      setIsOpen(false)
      presentFeature("performance_exports")
      return
    }
    if (lockRef.current) return
    lockRef.current = true
    setBusy(true)
    setExportCardMounted(true)
    try {
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
      })
      await downloadTradeShareCardPng(trade, instanceId)
    } finally {
      setExportCardMounted(false)
      lockRef.current = false
      setBusy(false)
    }
  }, [isPro, trade, instanceId])

  const openMessageShare = useCallback(() => {
    setIsOpen(false)
    setConversationOpen(true)
  }, [])

  const handleCopyLink = useCallback(async () => {
    if (!tradeIdForDm) return false
    return copyFeedDeepLinkToClipboard({
      kind: "trade",
      id: tradeIdForDm,
    })
  }, [tradeIdForDm])

  const handleClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation()
      e.preventDefault()
      if (mode === "message-only") {
        if (onSendClick) {
          onSendClick()
          return
        }
        setConversationOpen(true)
        return
      }
      setIsOpen(true)
    },
    [mode, onSendClick]
  )

  return (
    <>
      <FeedbackModal {...feedbackModalProps} />
      {mode === "full" && exportCardMounted
        ? createPortal(
            <div
              className="pointer-events-none fixed left-0 top-0 overflow-hidden"
              style={{
                width: 0,
                height: 0,
                opacity: 0,
                zIndex: -1,
              }}
              aria-hidden
            >
              <div style={{ width: TRADE_SHARE_EXPORT_WIDTH }}>
                <TradeShareCard
                  trade={trade}
                  exportId={exportDomId}
                  profile={profile}
                />
              </div>
            </div>,
            document.body
          )
        : null}

      {variant === "engagement" ? (
        <EngagementShareButton
          disabled={busy}
          ariaLabel="Share trade"
          className={className.trim()}
          onClick={handleClick}
        />
      ) : (
        <button
          type="button"
          disabled={busy}
          title={variant === "icon" ? "Share trade" : undefined}
          aria-label={variant === "icon" ? "Share trade" : undefined}
          onClick={handleClick}
          className={
            className.trim() ||
            "p-1 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 transition"
          }
        >
          {busy ? (
            variant === "icon" ? (
              <span className="text-xs tabular-nums">…</span>
            ) : (
              "Saving…"
            )
          ) : variant === "icon" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="h-4 w-4 text-blue-300"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 16V4m0 0l-4 4m4-4l4 4M4 20h16"
              />
            </svg>
          ) : (
            "📤"
          )}
        </button>
      )}

      {isOpen &&
        typeof window !== "undefined" &&
        createPortal(
          <div className={`${OVERLAY_MODAL_CENTER_CLASS} z-[99999] pointer-events-none`}>
            <div
              className={`${OVERLAY_BACKDROP_SCRIM_CLASS} pointer-events-auto`}
              onClick={() => setIsOpen(false)}
            />
            <div
              role="dialog"
              aria-modal
              aria-labelledby="share-trade-title"
              className={`${OVERLAY_PANEL_CLASS} pointer-events-auto z-10`}
              onClick={(e) => e.stopPropagation()}
            >
              <h2 id="share-trade-title" className={`mb-4 ${OVERLAY_PANEL_TITLE_CLASS}`}>
                Share Trade
              </h2>

              <div className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void handleDownload()
                    setIsOpen(false)
                  }}
                  className={`${UI_BUTTON_PRIMARY} w-full rounded-[var(--tt-radius-md)] py-2 text-sm font-semibold`}
                >
                  Download Image
                </button>

                <ShareCopyLinkButton
                  onCopy={handleCopyLink}
                  idleClassName="border-transparent bg-white/10 text-white hover:bg-white/20"
                  onCopyError={() =>
                    showPopup({ type: "error", message: "Could not copy link." })
                  }
                />

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false)
                    if (onSendClick) {
                      onSendClick()
                      return
                    }
                    openMessageShare()
                  }}
                  className={`${UI_BUTTON_SECONDARY} w-full rounded-[var(--tt-radius-md)] py-2 text-sm font-medium`}
                >
                  Send in Messages
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="mt-4 text-sm text-gray-400 hover:text-white"
              >
                Cancel
              </button>
            </div>
          </div>,
          document.body
        )}

      {!onSendClick ? (
        <ShareToConversationsModal
          open={conversationOpen && Boolean(tradeIdForDm)}
          onClose={() => setConversationOpen(false)}
          title="Send trade"
          tradeId={tradeIdForDm}
        />
      ) : null}
    </>
  )
}
