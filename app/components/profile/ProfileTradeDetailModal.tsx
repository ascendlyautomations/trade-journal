"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { supabase } from "@/lib/supabaseClient"
import { fetchTradeFeedPostByTradeId } from "@/lib/feedContent"
import PublishedTradeFeedPostDetail from "@/app/components/social/PublishedTradeFeedPostDetail"
import DetailModalShell, {
  scrollModalCommentsPane,
} from "@/app/components/ui/DetailModalShell"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import PublicSocialTradeStatsPanel from "@/app/components/trade/PublicSocialTradeStatsPanel"
import TradeDetailMediaWithClipOverlay from "@/app/components/trade/TradeDetailMediaWithClipOverlay"
import CopyTradedBadge from "@/app/components/trade/CopyTradedBadge"
import { publicSocialHeaderAccountBadge } from "@/lib/tradeSocialDetailDisplay"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import SocialDetailAuthorHeader from "@/app/components/social/SocialDetailAuthorHeader"
import FeedPostMetaRow from "@/app/components/feed/FeedPostMetaRow"
import { formatRR, formatSignedPnlDisplay } from "@/lib/formatDisplay"
import { isCopyTradedMode } from "@/lib/tradeMode"
import { postImageSrc } from "@/app/components/feed/feedPostHelpers"
import {
  TradeSocialProvider,
  TradeSocialEngagementBar,
  TradeSocialCommentsSection,
} from "@/app/components/TradeSocialLayer"
import {
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
  socialDetailEngagementSurface,
} from "@/app/components/ui/detailModalEngagement"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import type { ReelRow } from "@/lib/reels"
import type { ProfileCardIdentity, ProfileTradeRow } from "./profileTypes"

type ProfileTradeDetailModalProps = {
  trade: ProfileTradeRow
  profile: ProfileCardIdentity
  currentUserId?: string | null
  shareProfile?: { referral_code?: string | null } | null
  attachedReel?: ReelRow | null
  onOpenReplay?: () => void
  scrollToCommentsOnMount?: boolean
  onClose: () => void
  menuTrailing?: React.ReactNode
  onSharePost?: (post: Record<string, unknown>) => void
}

export default function ProfileTradeDetailModal({
  trade,
  profile,
  currentUserId,
  shareProfile,
  attachedReel,
  onOpenReplay,
  scrollToCommentsOnMount = false,
  onClose,
  menuTrailing,
  onSharePost,
}: ProfileTradeDetailModalProps) {
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const [commentsFocused, setCommentsFocused] = useState(scrollToCommentsOnMount)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [linkedFeedPost, setLinkedFeedPost] = useState<Record<
    string,
    unknown
  > | null>(null)
  const [feedPostResolved, setFeedPostResolved] = useState(false)
  const isMobile = useMobileWebShellViewport()
  const isNativeIos = useIsNativeIos()
  const engagementSurface = socialDetailEngagementSurface(isNativeIos)

  useEffect(() => {
    let cancelled = false
    setFeedPostResolved(false)
    setLinkedFeedPost(null)
    void (async () => {
      const item = await fetchTradeFeedPostByTradeId(supabase, String(trade.id))
      if (cancelled) return
      setLinkedFeedPost(
        item && typeof item === "object"
          ? (item as Record<string, unknown>)
          : null
      )
      setFeedPostResolved(true)
    })()
    return () => {
      cancelled = true
    }
  }, [trade.id])

  const imageSrc = postImageSrc(trade.image_url)
  const hasTradeMedia = Boolean(imageSrc || (attachedReel && onOpenReplay))
  const pnl = Number(trade.pnl)
  const pnlFinancial = Number.isFinite(pnl) ? pnl : null
  const ticker = trade.ticker != null ? String(trade.ticker) : "—"
  const direction = trade.direction != null ? String(trade.direction) : "—"
  const showCopyBadge = isCopyTradedMode(trade)
  const desc =
    trade.public_description != null
      ? String(trade.public_description).trim()
      : ""

  const scrollCommentsIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      scrollModalCommentsPane(commentsScrollRef.current)
    })
  }, [])

  useEffect(() => {
    if (scrollToCommentsOnMount) {
      setCommentsFocused(true)
      scrollCommentsIntoView()
    }
  }, [scrollToCommentsOnMount, scrollCommentsIntoView])

  const showEngagementInPanel = detailModalEngagementInPanel(
    hasTradeMedia,
    commentsFocused,
    isMobile
  )
  const metaOnLeft = detailModalMetaInLeftColumn(hasTradeMedia, isMobile)

  const tradeImageBlock = (
    <TradeDetailMediaWithClipOverlay
      imageSrc={imageSrc}
      displayMode={trade.image_display_mode as string | null | undefined}
      imageCrop={trade.image_crop}
      attachedReel={attachedReel}
      onOpenImage={(url) => setLightboxUrl(url)}
      onOpenClip={attachedReel && onOpenReplay ? onOpenReplay : undefined}
      imageClassName="block w-full overflow-hidden rounded-none"
    />
  )

  const tradeDetailMeta = (
    <div
      className={`${DETAIL_MODAL_MEDIA_DETAILS_CLASS} min-w-0 space-y-2 overflow-hidden text-xs md:text-sm`}
    >
      <div className="flex min-w-0 items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-1.5">
            <span className="text-base font-semibold text-[color:var(--tt-text)] md:text-lg">
              {ticker}
            </span>
            {!showCopyBadge && publicSocialHeaderAccountBadge(trade) ? (
              <>
                <span className="text-sm font-medium text-[color:var(--tt-text-muted)]">
                  |
                </span>
                <span className="text-sm font-medium text-[color:var(--tt-text-secondary)]">
                  {publicSocialHeaderAccountBadge(trade)}
                </span>
              </>
            ) : null}
          </div>
          <span className="text-[11px] font-semibold uppercase tracking-wide text-[color:var(--tt-text-secondary)]">
            {direction}
          </span>
          {showCopyBadge ? (
            <CopyTradedBadge trade={trade} className="mt-1" />
          ) : null}
        </div>
        <div className="shrink-0 text-right">
          <SignedFinancialText
            value={pnlFinancial}
            format={(amount) => formatSignedPnlDisplay(amount)}
            className="text-base font-semibold tabular-nums md:text-lg"
          />
          {trade.rr != null && trade.rr !== "" ? (
            <p className="text-xs font-semibold tabular-nums text-[color:var(--tt-text-muted)] md:text-sm">
              {formatRR(trade.rr)} R:R
            </p>
          ) : null}
        </div>
      </div>
      {desc ? (
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--tt-text)]">
          {desc}
        </p>
      ) : null}
      <PublicSocialTradeStatsPanel trade={trade} compact={metaOnLeft} />
    </div>
  )

  const pnlMeta = (
    <>
      <SignedFinancialText
        value={pnlFinancial}
        format={(amount) => formatSignedPnlDisplay(amount)}
      />
      <span className="text-[color:var(--tt-text-muted)]"> · </span>
      <span>
        {ticker} • {direction}
      </span>
    </>
  )

  const splitMedia = hasTradeMedia ? tradeImageBlock : null

  const engagementBar = (
    <TradeSocialEngagementBar
      engagementSurface={engagementSurface}
      onCommentsFocus={() => {
        setCommentsFocused(true)
        scrollCommentsIntoView()
      }}
      vaultContentRef={profileEngagementVaultRef(
        { contentType: "trade", contentID: String(trade.id) },
        String(profile.id),
        currentUserId
      )}
      shareTrade={trade}
      shareProfile={shareProfile ?? null}
    />
  )

  const splitPanel = (
    <MobileCommentFocusLayout
      commentsFocused={commentsFocused}
      mobileMedia={
        hasTradeMedia && !commentsFocused ? (
          <div className="flex flex-col">
            {tradeImageBlock}
            {!showEngagementInPanel ? (
              <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                {engagementBar}
              </div>
            ) : null}
          </div>
        ) : undefined
      }
      header={
        <SocialDetailAuthorHeader
          userId={String(profile.id)}
          avatarUrl={profile.avatar_url ?? null}
          username={profile.username || "User"}
          metaLabel={showCopyBadge ? "Copy Traded" : "Trade"}
          feedV2Kind={showCopyBadge ? "copy" : "trade"}
          postedAt={trade.created_at}
          trailing={menuTrailing}
          onClose={onClose}
        />
      }
      compactHeader={
        <CommentFocusCompactStrip
          userId={String(profile.id ?? "")}
          username={profile.username || "User"}
          avatarUrl={profile.avatar_url ?? null}
          meta={
            <>
              <FeedPostMetaRow
                label={showCopyBadge ? "Copy Traded" : "Trade"}
                labelClassName="font-medium text-[color:var(--tt-warning,var(--tt-accent))]"
                createdAt={trade.created_at}
              />
              <div className="mt-0.5 truncate text-xs font-medium text-[color:var(--tt-text-secondary)]">
                {pnlMeta}
              </div>
            </>
          }
          onExpand={() => setCommentsFocused(false)}
        />
      }
      engagement={showEngagementInPanel ? engagementBar : undefined}
      collapsibleContent={metaOnLeft ? undefined : tradeDetailMeta}
      comments={
        <TradeSocialCommentsSection
          className="min-h-0 flex-1"
          scrollContainerRef={commentsScrollRef}
        />
      }
    />
  )

  if (feedPostResolved && linkedFeedPost) {
    return (
      <PublishedTradeFeedPostDetail
        post={linkedFeedPost}
        tradeOverlay={trade}
        currentUserId={currentUserId}
        scrollToCommentsOnMount={scrollToCommentsOnMount}
        onClose={onClose}
        onSharePost={onSharePost ?? (() => {})}
        onOpenAttachedReel={
          attachedReel && onOpenReplay ? () => onOpenReplay() : undefined
        }
      />
    )
  }

  return (
  <>
    <TradeSocialProvider
      tradeId={trade.id}
      currentUserId={currentUserId ?? undefined}
      tradeOwnerUserId={trade.user_id ?? profile.id}
      commentsExpanded
      scrollToCommentsOnMount={scrollToCommentsOnMount}
      enableRealtime
    >
      <DetailModalShell
        ariaLabel="Trade details"
        headerVariant="none"
        layout="split"
        backdropClassName="bg-black/75 backdrop-blur-md"
        onClose={onClose}
        splitMedia={splitMedia}
        splitMediaDetails={metaOnLeft ? tradeDetailMeta : undefined}
        splitMediaActions={!showEngagementInPanel ? engagementBar : undefined}
        splitPanel={splitPanel}
        suppressMobileSplitMedia
      />
    </TradeSocialProvider>
    <ImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
  </>
  )
}