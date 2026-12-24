"use client"

import dynamic from "next/dynamic"
import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react"
import MobileWebOpenInAppLink from "@/app/components/mobile/MobileWebOpenInAppLink"
import DetailModalShell, {
  scrollModalCommentsPane,
} from "@/app/components/ui/DetailModalShell"
import { mobileWebOpenInAppContentLink } from "@/lib/mobileWebOpenInApp"
import DetailModalVideo from "@/app/components/ui/DetailModalVideo"
import type { ReelClipPlaybackHandle } from "@/app/components/ReelClipPlayback"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import FeedCommentsSection from "./FeedCommentsSection"
import SocialDetailAuthorHeader from "@/app/components/social/SocialDetailAuthorHeader"
import FeedPostMetaRow from "./FeedPostMetaRow"
import FeedReelOwnerMenu from "./FeedReelOwnerMenu"
import TradeReelSummaryStrip from "./TradeReelSummaryStrip"
import { feedCommentTarget } from "./feedPostHelpers"
import { resolveReelCaption } from "@/lib/reels"
import type { FeedLikeMeta } from "./FeedPostCard"
import { DETAIL_MODAL_STACKED_Z_INDEX_CLASS } from "@/app/components/ui/modalLayout"
import {
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
} from "@/app/components/ui/detailModalEngagement"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import {
  feedEngagementSurfaceForWeb,
  type FeedEngagementSurface,
} from "@/lib/feedEngagementPresentation"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"

const NativeIosMediaViewer = dynamic(
  () => import("@/app/components/ui/NativeIosMediaViewer"),
  { ssr: false }
)

type FeedReelDetailModalProps = {
  post: any
  user: any
  comments: any[]
  commentCount: number
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  commentSubmitting: boolean
  draftSyncRef: MutableRefObject<Record<string, string>>
  openCommentsRef: MutableRefObject<Record<string, boolean>>
  openTradeRef?: MutableRefObject<Record<string, boolean>>
  tradeExpandSignal?: number
  onClose: () => void
  onToggleLike: (post: any) => void
  onSubmitComment: (
    post: any,
    text: string,
    parentCommentId?: string | null,
    retryTempId?: string | null
  ) => Promise<boolean>
  onDeleteComment?: (comment: any) => Promise<boolean>
  onTogglePinComment?: (comment: any, pinned: boolean) => Promise<boolean>
  onSharePost: (post: any) => void
  canManageReel?: boolean
  menuOpen?: boolean
  onMenuToggle?: () => void
  onEditReel?: () => void
  onDeleteReel?: () => void
  onReplaceReelVideo?: () => void
  isTradeAttachedReel?: boolean
  /**
   * When opened above another detail modal (e.g. View Clip from Trade Details),
   * use the stacked z-index so this shell sits on top without unmounting the parent.
   */
  stacked?: boolean
  engagementSurface?: FeedEngagementSurface
}

export default function FeedReelDetailModal({
  post,
  user,
  comments,
  commentCount,
  likeMeta,
  likeBusy = false,
  commentSubmitting,
  draftSyncRef,
  openCommentsRef,
  openTradeRef,
  tradeExpandSignal = 0,
  onClose,
  onToggleLike,
  onSubmitComment,
  onDeleteComment,
  onTogglePinComment,
  onSharePost,
  canManageReel = false,
  menuOpen = false,
  onMenuToggle,
  onEditReel,
  onDeleteReel,
  onReplaceReelVideo,
  isTradeAttachedReel = false,
  stacked = false,
  engagementSurface: engagementSurfaceProp,
}: FeedReelDetailModalProps) {
  const nativeIos = useIsNativeIos()
  const engagementSurface =
    engagementSurfaceProp ?? feedEngagementSurfaceForWeb(nativeIos)
  const feedCommentsV2 =
    engagementSurface === "feed-v2" || engagementSurface === "profile-v2"
  const pid = String(post.id)
  const playbackRef = useRef<ReelClipPlaybackHandle>(null)
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const [commentsFocused, setCommentsFocused] = useState(
    () => Boolean(openCommentsRef.current[pid])
  )
  const isMobile = useMobileWebShellViewport()
  const [nativeFullscreen, setNativeFullscreen] = useState(false)
  const [nativeStartTime, setNativeStartTime] = useState(0)

  const commentTarget = useMemo(
    () => feedCommentTarget(pid, post),
    [pid, post]
  )

  const scrollCommentsIntoView = useCallback(() => {
    requestAnimationFrame(() => {
      scrollModalCommentsPane(commentsScrollRef.current)
    })
  }, [])

  const focusComments = useCallback(() => {
    setCommentsFocused(true)
    scrollCommentsIntoView()
  }, [scrollCommentsIntoView])

  useEffect(() => {
    if (openCommentsRef.current[pid]) {
      setCommentsFocused(true)
      scrollCommentsIntoView()
      openCommentsRef.current[pid] = false
    }
  }, [openCommentsRef, pid, scrollCommentsIntoView])

  useEffect(() => {
    if (!openTradeRef?.current[pid] && tradeExpandSignal === 0) return
    setCommentsFocused(false)
  }, [openTradeRef, pid, tradeExpandSignal])

  useEffect(() => {
    const playback = playbackRef
    return () => {
      const video = playback.current?.getVideoElement()
      if (video) {
        video.pause()
        video.removeAttribute("src")
        video.load()
      }
      playback.current?.pause()
    }
  }, [pid])

  const modalDetails = useMemo(() => {
    const rawAvatar = post.profiles?.avatar_url
    const avatarUrl =
      rawAvatar != null && String(rawAvatar).trim() !== ""
        ? String(rawAvatar).trim()
        : null
    const caption = resolveReelCaption(post)

    return {
      avatarUrl,
      username: post.profiles?.username || "User",
      caption,
    }
  }, [post])

  const openNativeFullscreen = useCallback(() => {
    if (!nativeIos) return
    const video = playbackRef.current?.getVideoElement()
    const time = video?.currentTime ?? 0
    playbackRef.current?.pause()
    setNativeStartTime(time)
    setNativeFullscreen(true)
  }, [nativeIos])

  const closeNativeFullscreen = useCallback(() => {
    setNativeFullscreen(false)
  }, [])

  const restoreInlineTime = useCallback(
    (_url: string, time: number) => {
      const video = playbackRef.current?.getVideoElement()
      if (!video || !Number.isFinite(time)) return
      try {
        video.currentTime = time
      } catch {
        // Seek may fail if element was recycled.
      }
    },
    []
  )

  const splitMedia = (
    <div
      className={nativeIos ? "relative" : undefined}
      onClick={
        nativeIos
          ? (e) => {
              e.preventDefault()
              e.stopPropagation()
              openNativeFullscreen()
            }
          : undefined
      }
      role={nativeIos ? "button" : undefined}
      tabIndex={nativeIos ? 0 : undefined}
      aria-label={nativeIos ? "Open fullscreen video" : undefined}
      onKeyDown={
        nativeIos
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                openNativeFullscreen()
              }
            }
          : undefined
      }
    >
      <div className={nativeIos ? "pointer-events-none" : undefined}>
        <DetailModalVideo
          ref={playbackRef}
          src={String(post.video_url)}
          poster={String(post.thumbnail_url)}
        />
      </div>
    </div>
  )

  const showEngagementInPanel = detailModalEngagementInPanel(
    true,
    commentsFocused,
    isMobile
  )

  const engagementRow = (
    <PostInteractionsEngagement
      post={post}
      user={user}
      comments={comments}
      commentCount={commentCount}
      likeMeta={likeMeta}
      likeBusy={likeBusy}
      onToggleLike={onToggleLike}
      onOpenComments={() => focusComments()}
      onSharePost={onSharePost}
      vaultContentRef={vaultRefFromFeedItem(post)}
      surface={engagementSurface}
    />
  )

  const engagementUnderMedia = !showEngagementInPanel ? (
    <div
      className={`${DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}${
        feedCommentsV2 ? " tt-feed-v2-detail-engagement-wrap" : ""
      }`}
    >
      {engagementRow}
    </div>
  ) : null

  const metaOnLeft = detailModalMetaInLeftColumn(true, isMobile)

  const reelDetailMeta = (
    <div className={`${DETAIL_MODAL_MEDIA_DETAILS_CLASS} space-y-1`}>
      <TradeReelSummaryStrip
        post={post}
        viewerUserId={user?.id ?? null}
        openTradeRef={openTradeRef}
        tradeExpandSignal={tradeExpandSignal}
        displayedClipCaption={modalDetails.caption}
      />
      {modalDetails.caption ? (
        <p className="whitespace-pre-wrap leading-relaxed text-[color:var(--tt-text)]">
          {modalDetails.caption}
        </p>
      ) : null}
    </div>
  )

  const splitPanel = (
    <MobileCommentFocusLayout
      commentsFocused={commentsFocused}
      mobileMediaBeforeHeader
      mobileMedia={
        !commentsFocused ? (
          <div className="flex flex-col">
            {splitMedia}
            {engagementUnderMedia}
          </div>
        ) : undefined
      }
      header={
        <SocialDetailAuthorHeader
          userId={String(post.user_id ?? "")}
          avatarUrl={modalDetails.avatarUrl}
          username={modalDetails.username}
          metaLabel="Clip"
          feedV2Kind="clip"
          postedAt={post.created_at}
          headerAccessory={
            <MobileWebOpenInAppLink
              link={mobileWebOpenInAppContentLink("clip", pid)}
              variant="inline"
            />
          }
          trailing={
            canManageReel ? (
              <FeedReelOwnerMenu
                menuOpen={menuOpen}
                onMenuToggle={() => onMenuToggle?.()}
                onEdit={() => onEditReel?.()}
                onDelete={() => onDeleteReel?.()}
                onReplaceVideo={() => onReplaceReelVideo?.()}
                isTradeAttached={isTradeAttachedReel}
              />
            ) : null
          }
          onClose={onClose}
        />
      }
      compactHeader={
        <CommentFocusCompactStrip
          userId={String(post.user_id ?? "")}
          username={modalDetails.username}
          avatarUrl={modalDetails.avatarUrl}
          meta={
            <FeedPostMetaRow
              label="Clip"
              labelClassName="font-medium text-violet-400/90"
              createdAt={post.created_at}
            />
          }
          onExpand={() => setCommentsFocused(false)}
        />
      }
      engagement={showEngagementInPanel ? engagementRow : undefined}
      collapsibleContent={metaOnLeft ? undefined : reelDetailMeta}
      comments={
        <FeedCommentsSection
          target={commentTarget}
          user={user}
          comments={comments}
          commentSubmitting={commentSubmitting}
          draftSyncRef={draftSyncRef}
          listScrollRef={commentsScrollRef}
          feedV2={feedCommentsV2}
          onSubmitComment={(context, text, parentCommentId, retryTempId) =>
            onSubmitComment(context, text, parentCommentId, retryTempId)
          }
          onDeleteComment={onDeleteComment}
          onTogglePinComment={onTogglePinComment}
        />
      }
    />
  )

  return (
    <>
      <DetailModalShell
        ariaLabel="Clip details"
        headerVariant="none"
        layout="split"
        onClose={onClose}
        splitMedia={splitMedia}
        splitMediaDetails={metaOnLeft ? reelDetailMeta : undefined}
        splitMediaActions={!showEngagementInPanel ? engagementRow : undefined}
        splitPanel={splitPanel}
        suppressMobileSplitMedia
        zIndexClass={
          stacked ? DETAIL_MODAL_STACKED_Z_INDEX_CLASS : undefined
        }
      />
      {nativeIos && nativeFullscreen ? (
        <NativeIosMediaViewer
          open
          items={[
            {
              type: "video",
              url: String(post.video_url),
              poster: String(post.thumbnail_url ?? ""),
              initialTime: nativeStartTime,
              startMuted: true,
            },
          ]}
          onClose={closeNativeFullscreen}
          zIndexClass={DETAIL_MODAL_STACKED_Z_INDEX_CLASS}
          onVideoTime={restoreInlineTime}
        />
      ) : null}
    </>
  )
}
