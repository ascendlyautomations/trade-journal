"use client"

import { memo, useCallback, useMemo, type MutableRefObject, type MouseEvent } from "react"
import {
  getModeStyles,
  normalizeFeedAccountType,
  postImageSrc,
  postPublicDescription,
  postTradeJoin,
  postAttachedReel,
} from "./feedPostHelpers"
import { formatPublicAccountTypeLabel } from "@/lib/publicAccountPrivacy"
import FeedPostActions from "./FeedPostActions"
import FeedPostBody from "./FeedPostBody"
import FeedPostHeader from "./FeedPostHeader"
import FeedPostModerationMenu from "./FeedPostModerationMenu"
import FeedPostScreenshot from "./FeedPostScreenshot"
import FeedTradeCardMedia from "./FeedTradeCardMedia"
import type { ReelRow } from "@/lib/reels"
import { isCopyTradedMode } from "@/lib/tradeMode"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import {
  feedTradeDisplayRr,
  feedTradePnlIsDisplayable,
  isFeedAttachedReelActionable,
} from "@/lib/feedTradeCardPresentation"

export type FeedLikeMeta = { count: number; liked: boolean }

const EMPTY_LIKE_META: FeedLikeMeta = { count: 0, liked: false }
const EMPTY_COMMENTS: any[] = []

export type FeedPostCardProps = {
  post: any
  user: any
  likeMeta?: FeedLikeMeta
  likeBusy?: boolean
  commentCount?: number
  comments?: any[]
  mediaPriority?: boolean
  commentSubmitting?: boolean
  draftSyncRef?: MutableRefObject<Record<string, string>>
  /** Read-only preview: no post detail navigation. */
  preview?: boolean
  onSelectPost: (post: any) => void
  onOpenComments: (post: any) => void
  onToggleLike: (post: any) => void
  onSubmitComment?: (post: any, text: string) => Promise<boolean>
  onSharePost: (post: any) => void
  onOpenAttachedReel?: (post: any, reel: ReelRow) => void
  /** Shared aspect-ratio media frame for homepage featured trade cards (contain, no re-crop). */
  screenshotFixedFrameClassName?: string
  hideAttachedReelPreview?: boolean
}

function accountBadgeV2Class(accountTypeRaw: string | null | undefined): string {
  const m = accountTypeRaw?.toLowerCase() ?? ""
  if (m === "funded") return "tt-feed-v2-account-badge-funded"
  if (m === "eval") return "tt-feed-v2-account-badge-eval"
  if (m === "live") return "tt-feed-v2-account-badge-live"
  return ""
}

function FeedPostCard({
  post,
  user,
  likeMeta = EMPTY_LIKE_META,
  likeBusy = false,
  commentCount,
  comments = EMPTY_COMMENTS,
  mediaPriority = false,
  preview = false,
  onSelectPost,
  onOpenComments,
  onToggleLike,
  onSharePost,
  onOpenAttachedReel,
  screenshotFixedFrameClassName,
  hideAttachedReelPreview = false,
}: FeedPostCardProps) {
  const isNativeIos = useIsNativeIos()
  const phoneWeb = !isNativeIos
  const useFeedV2 = !isNativeIos

  const handleOpenComments = useCallback(() => {
    onOpenComments(post)
  }, [onOpenComments, post])

  const handleArticleClick = useCallback(() => {
    onSelectPost(post)
  }, [onSelectPost, post])

  const handleArticleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault()
        onSelectPost(post)
      }
    },
    [onSelectPost, post]
  )

  const imageSrc = useMemo(() => postImageSrc(post.image_url), [post.image_url])
  const avatarUrl = useMemo(() => {
    const raw = post.profiles?.avatar_url
    if (raw == null) return null
    const trimmed = String(raw).trim()
    return trimmed !== "" ? trimmed : null
  }, [post.profiles?.avatar_url])
  const profileUsername = post.profiles?.username || "User"
  const tradeRow = useMemo(() => postTradeJoin(post), [post])
  const attachedReel = useMemo(() => postAttachedReel(post), [post])
  const actionableReel = isFeedAttachedReelActionable(attachedReel)
    ? attachedReel
    : null
  const publicDesc = useMemo(() => postPublicDescription(post), [post])
  const pnl = useMemo(() => Number(post.pnl), [post.pnl])
  const pnlDisplayable = feedTradePnlIsDisplayable(post.pnl)
  const pnlPositive = pnlDisplayable && pnl >= 0
  const isCopyTrade = isCopyTradedMode(tradeRow)
  const copyTradeModeSummary =
    typeof post.copy_trade_mode_summary === "string"
      ? post.copy_trade_mode_summary
      : null

  const displayRr = useMemo(
    () => feedTradeDisplayRr(post, tradeRow),
    [post, tradeRow]
  )

  const handleViewReel = useCallback(
    (e?: MouseEvent<HTMLButtonElement>) => {
      e?.stopPropagation()
      if (actionableReel && onOpenAttachedReel) {
        onOpenAttachedReel(post, actionableReel)
      }
    },
    [actionableReel, onOpenAttachedReel, post]
  )

  const tradeDisplay = useMemo(() => {
    const accountTypeRaw = normalizeFeedAccountType(
      tradeRow?.account_type ?? tradeRow?.mode
    )
    const accountTypeLabel =
      formatPublicAccountTypeLabel(accountTypeRaw) ?? accountTypeRaw
    return {
      tickerLabel: tradeRow?.ticker != null ? String(tradeRow.ticker) : "—",
      dirLabel: tradeRow?.direction != null ? String(tradeRow.direction) : "—",
      accountTypeNorm: isCopyTrade ? "" : accountTypeLabel,
      accountTypeStyles: useFeedV2
        ? accountBadgeV2Class(accountTypeRaw)
        : accountTypeRaw
          ? getModeStyles(accountTypeRaw)
          : "",
    }
  }, [tradeRow, isCopyTrade, useFeedV2])

  const hasScreenshot = Boolean(imageSrc)
  const linkedClipOnMedia = Boolean(
    hasScreenshot && actionableReel && !hideAttachedReelPreview
  )

  const articleClass = useFeedV2
    ? `tt-feed-v2-trade-card${preview ? " tt-feed-v2-trade-card--preview" : ""}${
        !hasScreenshot ? " tt-feed-v2-trade-card--no-media" : ""
      }${phoneWeb ? " max-md:rounded-none max-md:border-x-0" : ""}`
    : `${
        preview
          ? "bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-lg shadow-black/20"
          : "bg-white/5 border border-white/10 rounded-xl overflow-hidden shadow-lg shadow-black/20 cursor-pointer transition-all duration-200 hover:border-white/20 hover:shadow-xl hover:bg-white/[0.07]"
      }${
        phoneWeb
          ? " max-md:rounded-none max-md:border-x-0 max-md:shadow-none"
          : ""
      }`

  return (
    <article
      role={preview ? "article" : "button"}
      tabIndex={preview ? undefined : 0}
      onClick={preview ? undefined : handleArticleClick}
      onKeyDown={preview ? undefined : handleArticleKeyDown}
      className={articleClass}
    >
      <FeedPostHeader
        userId={post.user_id}
        avatarUrl={avatarUrl}
        username={profileUsername}
        metaLabel={isCopyTrade ? "Copy Traded" : "Trade"}
        metaLabelClassName={
          isCopyTrade
            ? "font-medium text-violet-300/90"
            : "font-medium text-amber-400/90"
        }
        postedAt={post.created_at}
        preview={preview}
        tradeV2={useFeedV2}
        feedV2Kind={isCopyTrade ? "copy" : "trade"}
        trailing={
          preview ? null : (
            <FeedPostModerationMenu post={post} viewerUserId={user?.id} />
          )
        }
      />

      {useFeedV2 ? (
        <FeedTradeCardMedia
          imageSrc={imageSrc}
          priority={mediaPriority}
          fixedFrameClassName={screenshotFixedFrameClassName}
          displayMode={
            tradeRow && typeof tradeRow === "object"
              ? (tradeRow as { image_display_mode?: string | null })
                  .image_display_mode
              : null
          }
          attachedReel={actionableReel}
          showLinkedClipOnMedia={linkedClipOnMedia}
          onViewReel={handleViewReel}
        />
      ) : (
        <FeedPostScreenshot
          imageSrc={imageSrc}
          priority={mediaPriority}
          fixedFrameClassName={screenshotFixedFrameClassName}
          displayMode={
            tradeRow && typeof tradeRow === "object"
              ? (tradeRow as { image_display_mode?: string | null })
                  .image_display_mode
              : null
          }
        />
      )}

      <FeedPostActions
        post={post}
        user={user}
        commentCount={commentCount ?? comments.length}
        likeMeta={likeMeta}
        likeBusy={likeBusy}
        onToggleLike={onToggleLike}
        onOpenComments={handleOpenComments}
        onSharePost={onSharePost}
        tradeV2={useFeedV2}
      />

      <FeedPostBody
        pnl={pnl}
        pnlDisplayable={pnlDisplayable}
        pnlPositive={pnlPositive}
        tickerLabel={tradeDisplay.tickerLabel}
        dirLabel={tradeDisplay.dirLabel}
        accountTypeNorm={tradeDisplay.accountTypeNorm}
        accountTypeStyles={tradeDisplay.accountTypeStyles}
        copyTradeModeSummary={copyTradeModeSummary}
        rr={displayRr}
        publicDesc={publicDesc}
        timingTrade={tradeRow}
        attachedReel={actionableReel}
        hideAttachedReelPreview={
          hideAttachedReelPreview || linkedClipOnMedia
        }
        onViewReel={
          actionableReel && onOpenAttachedReel ? handleViewReel : undefined
        }
        tradeV2={useFeedV2}
        compact={useFeedV2 && !hasScreenshot}
      />
    </article>
  )
}

export default memo(FeedPostCard)

export { EMPTY_COMMENTS, EMPTY_LIKE_META }