"use client"

import DropdownMenu from "@/app/components/ui/DropdownMenu"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import {
  TradeSocialProvider,
  TradeSocialEngagementBar,
} from "@/app/components/TradeSocialLayer"
import FeedPostCardEngagementRow from "@/app/components/feed/FeedPostCardEngagementRow"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import CopyTradeAccountModeBreakdown from "@/app/components/trade/CopyTradeAccountModeBreakdown"
import type { CopyTradeWireRow } from "@/lib/copyTradePresentation"
import {
  formatRR,
  formatSignedTradeCardPnl,
  formatTradePoints,
} from "@/lib/formatDisplay"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import { formatPublicAccountTypeLabel } from "@/lib/publicAccountPrivacy"
import { isCopyTradedMode } from "@/lib/tradeMode"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import TradeCardTimingBlock from "@/app/components/TradeCardTimingBlock"
import { Pin } from "lucide-react"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import type { ReelRow } from "@/lib/reels"
import type { ProfileCardIdentity, ProfileTradeRow } from "./profileTypes"

export type ProfileV2TradeGalleryCardProps = {
  trade: ProfileTradeRow
  profile: ProfileCardIdentity
  currentUserId?: string | null
  shareProfile?: { referral_code?: string | null } | null
  canManageTrade?: boolean
  onStartEditTrade?: () => void
  onTogglePinTrade?: () => void
  showInteractions?: boolean
  onOpenDetail?: () => void
  onOpenComments?: () => void
  attachedReel?: ReelRow | null
  onOpenReplay?: () => void
  screenshotPriority?: boolean
  /** Sibling rows for one copy action (accurate mode counts). */
  copyGroupMembers?: readonly CopyTradeWireRow[]
  /** When trade was published to the home feed — engagement uses posts.id. */
  feedPostId?: string | null
  onShareFeedPost?: (post: Record<string, unknown>) => void
}

export default function ProfileV2TradeGalleryCard({
  trade,
  profile,
  currentUserId,
  shareProfile,
  canManageTrade,
  onStartEditTrade,
  onTogglePinTrade,
  showInteractions,
  onOpenDetail,
  onOpenComments,
  attachedReel,
  onOpenReplay,
  screenshotPriority = false,
  copyGroupMembers,
  feedPostId = null,
  onShareFeedPost,
}: ProfileV2TradeGalleryCardProps) {
  const imageSrc = postImageSrc(trade.image_url)
  const pnlRaw = Number(trade.pnl)
  const pnl = Number.isFinite(pnlRaw) ? pnlRaw : NaN
  const direction = trade.direction != null ? String(trade.direction) : "—"
  const ticker = trade.ticker != null ? String(trade.ticker) : "—"
  const accountTypeNorm = String(trade.account_type ?? trade.mode ?? "")
    .trim()
    .toLowerCase()
  const rr =
    trade.rr != null && trade.rr !== "" ? formatRR(trade.rr) : null
  const pointsLabel =
    resolveTradePoints(trade) !== null ? formatTradePoints(trade) : null
  const showCopyBadge = isCopyTradedMode(trade)
  const accountLabel =
    !showCopyBadge && accountTypeNorm
      ? formatPublicAccountTypeLabel(accountTypeNorm) ??
        accountTypeNorm.toUpperCase()
      : null
  const hasMetaLine = Boolean(
    showCopyBadge || accountLabel || rr || pointsLabel
  )
  const clipOnScreenshot = Boolean(
    imageSrc && attachedReel && onOpenReplay
  )
  const clipInTiming = Boolean(
    attachedReel && onOpenReplay && !clipOnScreenshot
  )
  const vaultRef = profileEngagementVaultRef(
    { contentType: "trade", contentID: String(trade.id) },
    String(profile.id),
    currentUserId
  )

  const cardInner = (
    <article
      className="tt-profile-v2-trade-card"
      role="button"
      tabIndex={0}
      onClick={() => onOpenDetail?.()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpenDetail?.()
        }
      }}
    >
      <div className="tt-profile-v2-trade-card-header">
        <div className="tt-profile-v2-trade-header-title min-w-0 flex-1">
          {Number.isFinite(pnl) ? (
            <>
              <SignedFinancialText
                value={pnl}
                format={(amount) => formatSignedTradeCardPnl(amount)}
                className="tt-profile-v2-trade-pnl shrink-0"
              />
              <span className="tt-profile-v2-trade-muted shrink-0" aria-hidden>
                |
              </span>
            </>
          ) : null}
          <span className="tt-profile-v2-trade-ticker truncate">{ticker}</span>
          <span className="tt-profile-v2-trade-muted shrink-0">·</span>
          <span className="tt-profile-v2-trade-muted shrink-0 capitalize">
            {direction}
          </span>
          {trade.is_pinned ? (
            <Pin
              className="tt-profile-v2-pin-icon h-3.5 w-3.5 shrink-0 text-[var(--tt-accent)]"
              strokeWidth={2}
              aria-label="Pinned"
            />
          ) : null}
        </div>
        {canManageTrade ? (
          <div onClick={(e) => e.stopPropagation()}>
            <DropdownMenu
              stopPropagation
              menuClassName="z-[9100]"
              trigger={
                <span className="tt-profile-v2-trade-muted px-1">•••</span>
              }
              items={[
                {
                  id: "edit",
                  label: "Edit",
                  onSelect: () => onStartEditTrade?.(),
                },
                {
                  id: "pin",
                  label: trade.is_pinned ? "Unpin" : "Pin",
                  onSelect: () => onTogglePinTrade?.(),
                },
              ]}
            />
          </div>
        ) : null}
      </div>

      <div className="tt-profile-v2-trade-media-slot tt-profile-v2-trade-media--screenshot">
        {imageSrc ? (
          <>
            {attachedReel && onOpenReplay ? (
              <TradeDetailMediaWithClipOverlay
                imageSrc={imageSrc}
                displayMode={
                  trade.image_display_mode as string | null | undefined
                }
                imageCrop={trade.image_crop}
                attachedReel={attachedReel}
                onOpenClip={onOpenReplay}
                imageClassName="tt-profile-v2-trade-media-img"
                clipOverlaySize="compact"
                clipOverlayClassName="tt-profile-v2-trade-clip-btn"
              />
            ) : (
              <ContentMediaPreview
                src={imageSrc}
                preset="feed-thumb"
                displayMode={
                  trade.image_display_mode as string | null | undefined
                }
                imageCrop={trade.image_crop}
                priority={screenshotPriority}
                className="tt-profile-v2-trade-media-img"
              />
            )}
          </>
        ) : (
          <div className="tt-profile-v2-trade-media-placeholder">
            No screenshot
          </div>
        )}
      </div>

      <div className="tt-profile-v2-trade-card-body">
        <div className="tt-trade-metadata-stack tt-profile-v2-trade-details-stack">
          {hasMetaLine ? (
            <p className="tt-profile-v2-trade-meta-line">
              {showCopyBadge ? (
                <CopyTradedBadge
                  trade={trade}
                  className="tt-profile-v2-copy-badge shrink-0"
                />
              ) : accountLabel ? (
                <span className="tt-profile-v2-trade-meta-segment">
                  {accountLabel}
                </span>
              ) : null}
              {rr ? (
                <>
                  {showCopyBadge || accountLabel ? (
                    <span className="tt-profile-v2-trade-meta-sep" aria-hidden>
                      ·
                    </span>
                  ) : null}
                  <span className="tt-profile-v2-trade-meta-segment">
                    RR {rr}
                  </span>
                </>
              ) : null}
              {pointsLabel ? (
                <>
                  {showCopyBadge || accountLabel || rr ? (
                    <span className="tt-profile-v2-trade-meta-sep" aria-hidden>
                      ·
                    </span>
                  ) : null}
                  <span className="tt-profile-v2-trade-meta-segment">
                    PTS {pointsLabel}
                  </span>
                </>
              ) : null}
            </p>
          ) : null}
          {showCopyBadge ? (
            <CopyTradeAccountModeBreakdown
              trade={trade as CopyTradeWireRow}
              members={copyGroupMembers}
              surface="profile-v2"
            />
          ) : null}
          <TradeCardTimingBlock
            trade={trade}
            className="tt-profile-v2-trade-timing text-[11px] leading-snug md:text-xs"
            onViewReel={clipInTiming ? onOpenReplay : undefined}
            viewReelClassName="tt-profile-v2-trade-clip-btn"
          />
        </div>
        <div className="tt-profile-v2-trade-details-flex" aria-hidden />
      </div>

      {showInteractions ? (
        <div
          className="tt-profile-v2-trade-engagement"
          onClick={(e) => e.stopPropagation()}
        >
          {feedPostId ? (
            <FeedPostCardEngagementRow
              postId={feedPostId}
              tradeId={trade.id}
              postUserId={profile.id}
              currentUserId={currentUserId}
              surface="profile-v2"
              vaultContentRef={vaultRef}
              onOpenComments={() => onOpenComments?.()}
              onSharePost={(post) => onShareFeedPost?.(post)}
            />
          ) : (
            <TradeSocialEngagementBar
              engagementSurface="profile-v2"
              onCommentsFocus={() => onOpenComments?.()}
              vaultContentRef={vaultRef}
              shareTrade={trade}
              shareProfile={shareProfile ?? null}
            />
          )}
        </div>
      ) : null}
    </article>
  )

  if (!showInteractions || feedPostId) return cardInner

  return (
    <TradeSocialProvider
      tradeId={trade.id}
      currentUserId={currentUserId ?? undefined}
      tradeOwnerUserId={trade.user_id}
      commentsExpanded={false}
      onRequestComments={onOpenComments}
      deferCommentsUntilExpanded
    >
      {cardInner}
    </TradeSocialProvider>
  )
}