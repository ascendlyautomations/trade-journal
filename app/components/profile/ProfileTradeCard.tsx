"use client"

import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { useEffect, useRef, useState } from "react"
import DropdownMenu from "@/app/components/ui/DropdownMenu"
import ContentMediaPreview from "@/app/components/ContentMediaPreview"
import {
  TradeSocialProvider,
  TradeSocialEngagementBar,
  TradeSocialCommentsSection,
} from "@/app/components/TradeSocialLayer"
import { formatRR, formatTradePoints } from "@/lib/formatDisplay"
import { resolveTradePoints } from "@/lib/resolveTradePoints"
import TradeCardTimingBlock from "@/app/components/TradeCardTimingBlock"
import ExpandableText from "@/app/components/ui/ExpandableText"
import PublicSocialTradeStatsPanel from "@/app/components/trade/PublicSocialTradeStatsPanel"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import {
  publicSocialHeaderAccountBadge,
} from "@/lib/tradeSocialDetailDisplay"
import FeedPostMetaRow from "@/app/components/feed/FeedPostMetaRow"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import ProfileCardAuthorIdentity from "@/app/components/profile/ProfileCardAuthorIdentity"
import { formatPublicAccountTypeLabel } from "@/lib/publicAccountPrivacy"
import { isCopyTradedMode } from "@/lib/tradeMode"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import type { ReelRow } from "@/lib/reels"
import type {
  ProfileCardIdentity,
  ProfileTradeRow,
} from "./profileTypes"
import {
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS,
  DETAIL_MODAL_PANEL_ENGAGEMENT_CLASS,
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
} from "@/app/components/ui/detailModalEngagement"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"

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

export type ProfileTradeCardProps = {
  trade: ProfileTradeRow
  profile: ProfileCardIdentity
  currentUserId?: string | null
  /** Logged-in viewer profile (referral_code for share PNG) */
  shareProfile?: { referral_code?: string | null } | null
  canManageTrade?: boolean
  onStartEditTrade?: () => void
  onTogglePinTrade?: () => void
  showInteractions?: boolean
  onOpenDetail?: () => void
  onOpenComments?: () => void
  attachedReel?: ReelRow | null
  onOpenReplay?: () => void
  /** First visible card — prioritize screenshot download. */
  screenshotPriority?: boolean
  commentsExpanded?: boolean
  scrollToCommentsOnMount?: boolean
  inDetailModal?: boolean
  disableOpen?: boolean
  onImageClick?: (url: string) => void
}

function profileTradeVaultRef(
  tradeId: string,
  profile: ProfileCardIdentity,
  viewerUserId: string | null | undefined
) {
  return profileEngagementVaultRef(
    { contentType: "trade", contentID: String(tradeId) },
    String(profile.id),
    viewerUserId
  )
}

export default function ProfileTradeCard({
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
  commentsExpanded = false,
  scrollToCommentsOnMount = false,
  inDetailModal = false,
  disableOpen,
  onImageClick,
}: ProfileTradeCardProps) {
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const [commentsFocused, setCommentsFocused] = useState(
    Boolean(scrollToCommentsOnMount)
  )
  const isMobile = useMobileWebShellViewport()
  const imageSrc = postImageSrc(trade.image_url)
  const pnlRaw = Number(trade.pnl)
  const pnl = Number.isFinite(pnlRaw) ? pnlRaw : NaN
  const direction = trade.direction != null ? String(trade.direction) : "—"
  const ticker = trade.ticker != null ? String(trade.ticker) : "—"
  const accountTypeNorm = String(
    trade.account_type ?? trade.mode ?? ""
  )
    .trim()
    .toLowerCase()
  const rr =
    trade.rr != null && trade.rr !== "" ? formatRR(trade.rr) : "—"
  const resolvedPoints = resolveTradePoints(trade)
  const pointsLabel =
    resolvedPoints !== null ? formatTradePoints(trade) : null
  const pnlLabel = Number.isFinite(pnl)
    ? `${pnl >= 0 ? "+" : ""}${formatMoney(pnl)}`
    : "—"
  const desc = trade.public_description
    ? String(trade.public_description).trim()
    : ""
  const showCopyBadge = isCopyTradedMode(trade)
  const hasTradeMedia = Boolean(
    imageSrc || (attachedReel && onOpenReplay)
  )

  useEffect(() => {
    // This external focus request intentionally re-opens comments for deep links.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (scrollToCommentsOnMount) setCommentsFocused(true)
  }, [scrollToCommentsOnMount, trade.id])

  const tradeCompactMeta = (
    <>
      <span
        className={
          Number.isFinite(pnl)
            ? pnl >= 0
              ? "text-emerald-400"
              : "text-[color:var(--tt-negative)]"
            : "text-gray-400"
        }
      >
        {pnlLabel}
      </span>
      <span className="text-gray-400"> · </span>
      <span>
        {ticker} · {direction}
      </span>
    </>
  )

  const modalTradeHeader = (
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0 space-y-0.5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
          <span className="text-base font-semibold text-white md:text-lg">{ticker}</span>
          {!showCopyBadge && publicSocialHeaderAccountBadge(trade) ? (
            <>
              <span className="text-sm font-medium text-gray-500">|</span>
              <span className="text-sm font-medium text-gray-400">
                {publicSocialHeaderAccountBadge(trade)}
              </span>
            </>
          ) : null}
        </div>
        <span className="text-[11px] font-semibold uppercase tracking-wide text-gray-300">
          {direction}
        </span>
        {showCopyBadge ? <CopyTradedBadge trade={trade} className="mt-1" /> : null}
      </div>
      <div className="shrink-0 text-right">
        <span
          className={`text-base font-semibold tabular-nums md:text-lg ${
            Number.isFinite(pnl)
              ? pnl >= 0
                ? "text-emerald-400"
                : "text-[color:var(--tt-negative)]"
              : "text-gray-400"
          }`}
        >
          {pnlLabel}
        </span>
        <p className="text-xs font-semibold tabular-nums text-gray-400 md:text-sm">
          RR {rr}
        </p>
      </div>
    </div>
  )

  const tradeModalDetails = (
    <div className="space-y-2">
      {modalTradeHeader}
      {desc ? (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-white">{desc}</p>
      ) : null}
      <PublicSocialTradeStatsPanel trade={trade} />
    </div>
  )

  const tradeDetails = (
    <>
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 overflow-hidden text-xs text-gray-100 md:text-sm">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span
            className={
              `shrink-0 text-sm font-bold tabular-nums md:text-base ${
                Number.isFinite(pnl)
                  ? pnl >= 0
                    ? "text-emerald-400"
                    : "text-[color:var(--tt-negative)]"
                  : "text-gray-400"
              }`
            }
          >
            {pnlLabel}
          </span>

          {trade.id ? (
            <IntentPrefetchLink
              href={`/trade/${trade.id}`}
              prefetch={false}
              className="min-w-0 truncate font-medium text-white hover:text-blue-200"
              onClick={(e) => e.stopPropagation()}
            >
              {ticker} · {direction}
            </IntentPrefetchLink>
          ) : (
            <span className="min-w-0 truncate font-medium text-white">
              {ticker} · {direction}
            </span>
          )}

          {showCopyBadge ? (
            <CopyTradedBadge trade={trade} className="shrink-0" />
          ) : accountTypeNorm ? (
            <span
              className={`
          shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium md:text-xs
          ${
            accountTypeNorm === "funded"
              ? "tt-v2-fin-pill--pos"
              : accountTypeNorm === "eval"
                ? "bg-yellow-500/20 text-yellow-300 border border-yellow-400/30"
                : accountTypeNorm === "live"
                  ? "bg-blue-500/20 text-blue-300 border border-blue-400/30"
                  : "bg-white/10 text-white/60"
          }
        `}
            >
              {formatPublicAccountTypeLabel(accountTypeNorm) ?? accountTypeNorm.toUpperCase()}
            </span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums text-gray-300 md:text-sm">
          <span>RR {rr}</span>
          {pointsLabel ? <span>Pts {pointsLabel}</span> : null}
        </div>
      </div>
      {desc ? (
        <div className="tt-profile-trade-description">
          <div className="tt-profile-trade-description-full">
            <ExpandableText
              className="min-w-0 px-0.5 text-xs leading-snug text-white md:px-1 md:leading-relaxed md:text-sm"
              textClassName="break-words text-white"
              collapsedLines={3}
              stopPropagation
            >
              {desc}
            </ExpandableText>
          </div>
          <p className="tt-profile-trade-description-browse px-0.5 text-xs leading-snug text-white">
            {desc}
          </p>
        </div>
      ) : null}
      <div className="tt-profile-trade-timing">
        <TradeCardTimingBlock
          trade={trade}
          onViewReel={
            attachedReel && onOpenReplay ? onOpenReplay : undefined
          }
        />
      </div>
    </>
  )

  const cardShellClass = inDetailModal
    ? "flex min-h-0 w-full flex-1 flex-col overflow-hidden bg-transparent md:flex-row"
    : `h-fit w-full overflow-hidden rounded-xl border border-white/10 bg-white/5 shadow-lg shadow-black/20 ${
        onOpenDetail && !disableOpen
          ? "cursor-pointer transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:shadow-xl"
          : ""
      }`

  const tradeAuthorHeader = (
    <div className="tt-profile-trade-header flex shrink-0 items-center justify-between border-b border-white/5 px-3 py-2 md:px-4 md:py-3">
      <div className="flex min-w-0 items-center gap-2.5 md:gap-3">
        <ProfileCardAuthorIdentity
          username={profile.username}
          avatarUrl={profile.avatar_url}
          meta={
            <FeedPostMetaRow
              label={showCopyBadge ? "Copy Traded" : "Trade"}
              labelClassName="font-medium text-amber-400/90"
              createdAt={trade.created_at}
              suffix={
                trade.is_pinned ? (
                  <span className="ml-1.5" aria-label="Pinned">
                    📌
                  </span>
                ) : null
              }
            />
          }
        />
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {canManageTrade ? (
          <div onClick={(e) => e.stopPropagation()}>
            <DropdownMenu
              stopPropagation
              menuClassName="z-[9100]"
              trigger={
                <span className="px-1 text-gray-400 hover:text-white">•••</span>
              }
              items={[
                {
                  id: "edit",
                  label: "Edit Post",
                  onSelect: () => onStartEditTrade?.(),
                },
                {
                  id: "pin",
                  label: trade.is_pinned ? "Unpin Trade" : "Pin Trade",
                  onSelect: () => onTogglePinTrade?.(),
                },
              ]}
            />
          </div>
        ) : null}
      </div>
    </div>
  )

  const tradeImageBlock = (
    <TradeDetailMediaWithClipOverlay
      imageSrc={imageSrc}
      displayMode={trade.image_display_mode as string | null | undefined}
      imageCrop={trade.image_crop}
      attachedReel={attachedReel}
      onOpenImage={onImageClick ? (url) => onImageClick(url) : undefined}
      onOpenClip={attachedReel && onOpenReplay ? onOpenReplay : undefined}
      imageClassName="block w-full overflow-hidden rounded-none"
    />
  )

  const tradeFeedImage = imageSrc ? (
    <ContentMediaPreview
      src={imageSrc}
      preset="feed-thumb"
      displayMode={trade.image_display_mode as string | null | undefined}
      imageCrop={trade.image_crop}
      priority={screenshotPriority}
      onClick={onImageClick}
      className="tt-profile-trade-media"
    />
  ) : (
    <div className="tt-profile-trade-media flex min-h-[4rem] w-full items-center justify-center bg-gradient-to-br from-white/5 to-white/[0.02] py-6 text-xs text-gray-400 md:min-h-[5rem] md:py-8">
      No screenshot
    </div>
  )

  const tradeEngagementBar = showInteractions ? (
    <TradeSocialEngagementBar
      onCommentsFocus={() => setCommentsFocused(true)}
      vaultContentRef={profileTradeVaultRef(trade.id, profile, currentUserId)}
      shareTrade={trade}
      shareProfile={shareProfile ?? null}
    />
  ) : null

  if (inDetailModal) {
    const modalArticle = (
      <article className={cardShellClass}>
        {hasTradeMedia ? (
          <div className="tt-social-detail-modal-left hidden md:min-h-0 md:flex-1 md:flex-col md:overflow-y-auto md:border-r md:border-[color:var(--tt-border)] md:flex">
            <div className={DETAIL_MODAL_MEDIA_COLUMN_STACK_CLASS}>
              {tradeImageBlock}
              {detailModalMetaInLeftColumn(hasTradeMedia, isMobile) ? (
                <div className={DETAIL_MODAL_MEDIA_DETAILS_CLASS}>
                  {tradeModalDetails}
                </div>
              ) : null}
              {tradeEngagementBar &&
              !detailModalEngagementInPanel(
                hasTradeMedia,
                commentsFocused,
                isMobile
              ) ? (
                <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                  {tradeEngagementBar}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        <div className="tt-social-detail-modal-panel flex min-h-0 flex-1 flex-col overflow-hidden md:w-[min(100%,26rem)] md:shrink-0 lg:w-[28rem]">
          {showInteractions ? (
              <MobileCommentFocusLayout
                commentsFocused={commentsFocused}
                header={tradeAuthorHeader}
                compactHeader={
                  <CommentFocusCompactStrip
                    userId={String(profile.id ?? "")}
                    username={profile.username}
                    avatarUrl={profile.avatar_url}
                    meta={
                      <>
                        <FeedPostMetaRow
                          label={showCopyBadge ? "Copy Traded" : "Trade"}
                          labelClassName="font-medium text-amber-400/90"
                          createdAt={trade.created_at}
                        />
                        <div className="mt-0.5 truncate text-xs font-medium text-gray-300">
                          {tradeCompactMeta}
                        </div>
                      </>
                    }
                    onExpand={() => setCommentsFocused(false)}
                  />
                }
                mobileMedia={
                  hasTradeMedia && !commentsFocused ? (
                    <div className="flex flex-col">
                      {tradeImageBlock}
                      {tradeEngagementBar &&
                      !detailModalEngagementInPanel(
                        hasTradeMedia,
                        commentsFocused,
                        isMobile
                      ) ? (
                        <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                          {tradeEngagementBar}
                        </div>
                      ) : null}
                    </div>
                  ) : undefined
                }
                engagement={
                  detailModalEngagementInPanel(
                    hasTradeMedia,
                    commentsFocused,
                    isMobile
                  )
                    ? tradeEngagementBar ?? undefined
                    : undefined
                }
                engagementClassName={`${DETAIL_MODAL_PANEL_ENGAGEMENT_CLASS} md:px-4`}
                collapsibleContent={
                  detailModalMetaInLeftColumn(hasTradeMedia, isMobile) ? undefined : (
                    <div className="space-y-2 px-3 pb-2 pt-1.5 md:space-y-2 md:px-4 md:pb-3 md:pt-2">
                      {tradeModalDetails}
                    </div>
                  )
                }
                comments={
                  commentsExpanded ? (
                    <TradeSocialCommentsSection
                      className="px-3 pb-3 md:px-4 md:pb-4"
                      scrollContainerRef={commentsScrollRef}
                    />
                  ) : null
                }
              />
          ) : (
            <>
              {tradeAuthorHeader}
              {imageSrc ? (
                <div className="shrink-0 md:hidden">{tradeImageBlock}</div>
              ) : null}
              <div className="space-y-2 p-3 md:space-y-3 md:p-4">{tradeModalDetails}</div>
            </>
          )}
        </div>
      </article>
    )

    if (showInteractions) {
      return (
        <TradeSocialProvider
          tradeId={trade.id}
          currentUserId={currentUserId ?? undefined}
          tradeOwnerUserId={trade.user_id}
          commentsExpanded={commentsExpanded}
          onRequestComments={commentsExpanded ? undefined : onOpenComments}
          scrollToCommentsOnMount={scrollToCommentsOnMount}
          enableRealtime
        >
          {modalArticle}
        </TradeSocialProvider>
      )
    }

    return modalArticle
  }

  return (
    <article
      className={cardShellClass}
      role={onOpenDetail && !disableOpen ? "button" : undefined}
      tabIndex={onOpenDetail && !disableOpen ? 0 : undefined}
      onClick={() => {
        if (onOpenDetail && !disableOpen) onOpenDetail()
      }}
      onKeyDown={(e) => {
        if (!onOpenDetail || disableOpen) return
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault()
          onOpenDetail()
        }
      }}
    >
      {tradeAuthorHeader}

      {tradeFeedImage}

      {showInteractions ? (
        <div onKeyDown={(e) => e.stopPropagation()}>
            <TradeSocialProvider
              tradeId={trade.id}
              currentUserId={currentUserId ?? undefined}
              tradeOwnerUserId={trade.user_id}
              commentsExpanded={commentsExpanded}
              onRequestComments={commentsExpanded ? undefined : onOpenComments}
              scrollToCommentsOnMount={scrollToCommentsOnMount}
              deferCommentsUntilExpanded={!commentsExpanded}
            >
            <div className="border-t border-white/10 px-3 py-1 md:px-4">
              <TradeSocialEngagementBar
                vaultContentRef={profileTradeVaultRef(
                  trade.id,
                  profile,
                  currentUserId
                )}
                shareTrade={trade}
                shareProfile={shareProfile ?? null}
              />
            </div>
            <div className="tt-profile-trade-body space-y-2 px-3 pb-2 md:space-y-3 md:px-4 md:pb-3">
              {tradeDetails}
            </div>
            {commentsExpanded ? (
              <TradeSocialCommentsSection className="px-3 pb-3 md:px-4 md:pb-4" />
            ) : null}
          </TradeSocialProvider>
        </div>
      ) : (
        <div className="tt-profile-trade-body space-y-2 p-3 md:space-y-3 md:p-4">{tradeDetails}</div>
      )}
    </article>
  )
}