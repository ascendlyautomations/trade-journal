"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type MutableRefObject } from "react"
import MobileWebOpenInAppLink from "@/app/components/mobile/MobileWebOpenInAppLink"
import DetailModalShell, {
  scrollModalCommentsPane,
} from "@/app/components/ui/DetailModalShell"
import { mobileWebOpenInAppContentLink } from "@/lib/mobileWebOpenInApp"
import DetailModalImage from "@/app/components/ui/DetailModalImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { vaultRefFromFeedItem } from "@/lib/vault/refs"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import {
  achievementFromPost,
  isAchievementFeedPost,
} from "@/lib/achievementPostEngagement"
import { isRoomSharePost } from "@/lib/roomSharePost"
import {
  achievementImagePublicUrl,
  profilePostPublicUrl,
} from "@/lib/storagePublicUrl"
import FeedAchievementDetailMeta from "./FeedAchievementDetailMeta"
import FeedCommentsSection from "./FeedCommentsSection"
import SocialDetailAuthorHeader from "@/app/components/social/SocialDetailAuthorHeader"
import FeedPostMetaRow from "./FeedPostMetaRow"
import FeedRoomShareCard from "./FeedRoomShareCard"
import { feedCommentTarget } from "./feedPostHelpers"
import {
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
} from "@/app/components/ui/detailModalEngagement"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import {
  feedEngagementSurfaceForWeb,
  type FeedEngagementSurface,
} from "@/lib/feedEngagementPresentation"
import type { FeedLikeMeta } from "./FeedPostCard"
import { queueCreatorContentView } from "@/lib/creatorContentViews"

type FeedProfilePostDetailModalProps = {
  post: any
  user: any
  comments: any[]
  commentCount: number
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  commentSubmitting: boolean
  draftSyncRef: MutableRefObject<Record<string, string>>
  openCommentsRef: MutableRefObject<Record<string, boolean>>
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
  engagementSurface?: FeedEngagementSurface
}

export default function FeedProfilePostDetailModal({
  post,
  user,
  comments,
  commentCount,
  likeMeta,
  likeBusy = false,
  commentSubmitting,
  draftSyncRef,
  openCommentsRef,
  onClose,
  onToggleLike,
  onSubmitComment,
  onDeleteComment,
  onTogglePinComment,
  onSharePost,
  engagementSurface: engagementSurfaceProp,
}: FeedProfilePostDetailModalProps) {
  const pid = String(post.id)
  const contentKind = isAchievementFeedPost(post)
    ? "achievement_post"
    : post.feed_kind === "reel" || post.reel_id
      ? "reel"
      : "profile_post"
  useEffect(() => {
    queueCreatorContentView({
      content_kind: contentKind,
      content_id: pid,
      surface: "detail",
    })
  }, [contentKind, pid])
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const [commentsFocused, setCommentsFocused] = useState(
    () => Boolean(openCommentsRef.current[pid])
  )
  const isMobile = useMobileWebShellViewport()
  const isNativeIos = useIsNativeIos()
  const engagementSurface =
    engagementSurfaceProp ?? feedEngagementSurfaceForWeb(isNativeIos)
  const feedCommentsV2 =
    engagementSurface === "feed-v2" || engagementSurface === "profile-v2"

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

  const isAchievement = isAchievementFeedPost(post)
  const achievement = useMemo(
    () => (isAchievement ? achievementFromPost(post) : null),
    [isAchievement, post]
  )
  const achievementImageSrc = useMemo(
    () =>
      achievement ? achievementImagePublicUrl(achievement.image_url) : null,
    [achievement]
  )

  useEffect(() => {
    if (!achievementImageSrc) return
    const img = new Image()
    img.src = achievementImageSrc
  }, [achievementImageSrc])

  const modalPostDetails = useMemo(() => {
    const rawAvatar = post.profiles?.avatar_url
    const avatarUrl =
      rawAvatar != null && String(rawAvatar).trim() !== ""
        ? String(rawAvatar).trim()
        : null
    const content =
      post.content != null && String(post.content).trim() !== ""
        ? String(post.content).trim()
        : null

    return {
      imageSrc: profilePostPublicUrl(post.image_url),
      content,
      avatarUrl,
      username: post.profiles?.username || "User",
    }
  }, [post])

  const splitMedia = isAchievement && achievement ? (
    achievementImageSrc ? (
      <DetailModalImage
        src={achievementImageSrc}
        onClick={setLightboxUrl}
      />
    ) : null
  ) : isRoomSharePost(post) ? (
    <div className="flex h-full w-full items-center justify-center p-4">
      <FeedRoomShareCard
        post={post}
        viewerUserId={user?.id ?? null}
        className="w-full max-w-md"
      />
    </div>
  ) : modalPostDetails.imageSrc != null ? (
    <DetailModalImage
      src={modalPostDetails.imageSrc}
      imageCrop={post.image_crop}
      onClick={setLightboxUrl}
    />
  ) : null

  const hasMedia = splitMedia != null
  const showEngagementInPanel = detailModalEngagementInPanel(
    hasMedia,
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

  const metaOnLeft = detailModalMetaInLeftColumn(hasMedia, isMobile)

  const postDetailMeta =
    isAchievement && achievement ? (
      <FeedAchievementDetailMeta
        achievement={achievement}
        className={DETAIL_MODAL_MEDIA_DETAILS_CLASS}
      />
    ) : (
      <div className={`${DETAIL_MODAL_MEDIA_DETAILS_CLASS} space-y-1`}>
        {modalPostDetails.content ? (
          <p className="whitespace-pre-wrap leading-relaxed text-[color:var(--tt-text)]">
            {modalPostDetails.content}
          </p>
        ) : null}
      </div>
    )

  const splitPanel = (
    <MobileCommentFocusLayout
      commentsFocused={commentsFocused}
      mobileMediaBeforeHeader
      mobileMedia={
        hasMedia && !commentsFocused ? (
          <div className="flex flex-col">
            {splitMedia}
            {engagementUnderMedia}
          </div>
        ) : undefined
      }
      header={
        <SocialDetailAuthorHeader
          userId={String(post.user_id ?? "")}
          avatarUrl={modalPostDetails.avatarUrl}
          username={modalPostDetails.username}
          metaLabel={isAchievement ? "Achievement" : "Post"}
          feedV2Kind={isAchievement ? "achievement" : "post"}
          postedAt={post.created_at}
          headerAccessory={
            isAchievement ? null : (
              <MobileWebOpenInAppLink
                link={mobileWebOpenInAppContentLink("post", pid)}
                variant="inline"
              />
            )
          }
          onClose={onClose}
        />
      }
      compactHeader={
        <CommentFocusCompactStrip
          userId={String(post.user_id ?? "")}
          username={modalPostDetails.username}
          avatarUrl={modalPostDetails.avatarUrl}
          meta={
            <FeedPostMetaRow
              label={isAchievement ? "Achievement" : "Post"}
              labelClassName={
                isAchievement ? "font-medium text-amber-400/90" : undefined
              }
              createdAt={post.created_at}
            />
          }
          onExpand={() => setCommentsFocused(false)}
        />
      }
      engagement={showEngagementInPanel ? engagementRow : undefined}
      collapsibleContent={metaOnLeft ? undefined : postDetailMeta}
      comments={
        <FeedCommentsSection
          target={feedCommentTarget(pid, post)}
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
        ariaLabel={isAchievement ? "Achievement details" : "Post details"}
        headerVariant="none"
        layout="split"
        onClose={onClose}
        splitMedia={splitMedia}
        splitMediaDetails={metaOnLeft ? postDetailMeta : undefined}
        splitMediaActions={!showEngagementInPanel ? engagementRow : undefined}
        splitPanel={splitPanel}
        suppressMobileSplitMedia
      />
      <ImageLightbox
        imageUrl={lightboxUrl}
        onClose={() => setLightboxUrl(null)}
        alt={achievement?.title ?? "Achievement certificate"}
      />
    </>
  )
}
