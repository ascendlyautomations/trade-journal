"use client"

import DropdownMenu from "@/app/components/ui/DropdownMenu"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import {
  TradeSocialProvider,
  TradeSocialEngagementBar,
} from "@/app/components/TradeSocialLayer"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import { formatRR, formatTradePoints } from "@/lib/formatDisplay"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import { formatPublicAccountTypeLabel } from "@/lib/publicAccountPrivacy"
import { isCopyTradedMode } from "@/lib/tradeMode"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import TradeCardTimingBlock from "@/app/components/TradeCardTimingBlock"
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
}

function formatMoney(v: number) {
  return v < 0
    ? `-$${Math.abs(v).toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
    : `$${v.toLocaleString(undefined, {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })}`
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
  const pnlLabel = Number.isFinite(pnl)
    ? `${pnl >= 0 ? "+" : ""}${formatMoney(pnl)}`
    : "—"
  const showCopyBadge = isCopyTradedMode(trade)
  const sentiment = Number.isFinite(pnl)
    ? pnl >= 0
      ? "positive"
      : "negative"
    : undefined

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
        <div className="tt-profile-v2-trade-meta min-w-0 flex-1">
          <span className="tt-profile-v2-trade-ticker truncate">{ticker}</span>
          <span className="tt-profile-v2-trade-muted">·</span>
          <span className="tt-profile-v2-trade-muted">{direction}</span>
          {trade.is_pinned ? (
            <span className="tt-profile-v2-pin-badge" aria-label="Pinned">
              📌
            </span>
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

      {imageSrc ? (
        <div
          className="tt-profile-v2-trade-media--screenshot tt-profile-trade-media relative w-full overflow-hidden"
          onClick={(e) => e.stopPropagation()}
        >
          {attachedReel && onOpenReplay ? (
            <TradeDetailMediaWithClipOverlay
              imageSrc={imageSrc}
              displayMode={trade.image_display_mode as string | null | undefined}
              imageCrop={trade.image_crop}
              attachedReel={attachedReel}
              onOpenClip={onOpenReplay}
              imageClassName="block w-full max-h-[12.5rem] object-cover"
            />
          ) : (
            <ContentMediaPreview
              src={imageSrc}
              preset="feed-thumb"
              displayMode={trade.image_display_mode as string | null | undefined}
              imageCrop={trade.image_crop}
              priority={screenshotPriority}
              className="block w-full max-h-[12.5rem] object-cover"
            />
          )}
        </div>
      ) : (
        <p className="tt-profile-v2-trade-no-media">No screenshot attached</p>
      )}

      <div className="tt-profile-v2-trade-card-body space-y-1.5">
        <div className="tt-profile-v2-trade-meta">
          <span
            className="tt-profile-v2-trade-pnl"
            data-sentiment={sentiment}
          >
            {pnlLabel}
          </span>
          {rr ? (
            <span className="tt-profile-v2-trade-muted">RR {rr}</span>
          ) : null}
          {pointsLabel ? (
            <span className="tt-profile-v2-trade-muted">Pts {pointsLabel}</span>
          ) : null}
        </div>
        <div className="tt-profile-v2-trade-meta">
          {showCopyBadge ? (
            <CopyTradedBadge trade={trade} className="shrink-0" />
          ) : accountTypeNorm ? (
            <span className="tt-profile-v2-trade-muted">
              {formatPublicAccountTypeLabel(accountTypeNorm) ??
                accountTypeNorm.toUpperCase()}
            </span>
          ) : null}
        </div>
        <TradeCardTimingBlock
          trade={trade}
          onViewReel={
            attachedReel && onOpenReplay ? onOpenReplay : undefined
          }
        />
      </div>

      {showInteractions ? (
        <div
          className="tt-profile-v2-trade-engagement"
          onClick={(e) => e.stopPropagation()}
        >
          <TradeSocialEngagementBar
            onCommentsFocus={() => onOpenComments?.()}
            vaultContentRef={vaultRef}
            shareTrade={trade}
            shareProfile={shareProfile ?? null}
          />
        </div>
      ) : null}
    </article>
  )

  if (!showInteractions) return cardInner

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