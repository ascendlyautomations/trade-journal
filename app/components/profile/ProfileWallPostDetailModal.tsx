"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import DetailModalShell, {
  scrollModalCommentsPane,
} from "@/app/components/ui/DetailModalShell"
import DetailModalImage from "@/app/components/ui/DetailModalImage"
import ImageLightbox from "@/app/components/ui/ImageLightbox"
import { PostInteractionsEngagement } from "@/app/components/PostInteractions"
import { profileEngagementVaultRef } from "@/lib/vault/refs"
import { CommentFocusCompactStrip } from "@/app/components/comments/CommentFocusCompactStrip"
import MobileCommentFocusLayout from "@/app/components/comments/MobileCommentFocusLayout"
import { isRoomSharePost } from "@/lib/roomSharePost"
import FeedCommentsSection from "@/app/components/feed/FeedCommentsSection"
import SocialDetailAuthorHeader from "@/app/components/social/SocialDetailAuthorHeader"
import FeedPostMetaRow from "@/app/components/feed/FeedPostMetaRow"
import FeedRoomShareCard from "@/app/components/feed/FeedRoomShareCard"
import { feedCommentTarget } from "@/app/components/feed/feedPostHelpers"
import {
  detailModalEngagementInPanel,
  detailModalMetaInLeftColumn,
  DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS,
  DETAIL_MODAL_MEDIA_DETAILS_CLASS,
  socialDetailEngagementSurface,
} from "@/app/components/ui/detailModalEngagement"
import { useMobileWebShellViewport } from "@/lib/mobileWebShellViewport"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import type { FeedLikeMeta } from "@/app/components/feed/FeedPostCard"
import type { ProfileCardIdentity } from "./profileTypes"
import { profileWallImageSrc } from "./ProfilePostCard"

type ProfileWallPostDetailModalProps = {
  post: any
  profile: ProfileCardIdentity
  user: { id: string } | null
  comments: any[]
  likeMeta: FeedLikeMeta
  likeBusy?: boolean
  commentSubmitting: boolean
  openCommentsOnMount?: boolean
  onClose: () => void
  onToggleLike: () => void
  onSubmitComment: (
    text: string,
    parentCommentId?: string | null,
    retryTempId?: string | null
  ) => Promise<boolean>
  onDeleteComment?: (comment: any) => Promise<boolean>
  onTogglePinComment?: (comment: any, pinned: boolean) => Promise<boolean>
  onSharePost?: (post: any) => void
  menuTrailing?: React.ReactNode
}

export default function ProfileWallPostDetailModal({
  post,
  profile,
  user,
  comments,
  likeMeta,
  likeBusy = false,
  commentSubmitting,
  openCommentsOnMount = false,
  onClose,
  onToggleLike,
  onSubmitComment,
  onDeleteComment,
  onTogglePinComment,
  onSharePost,
  menuTrailing,
}: ProfileWallPostDetailModalProps) {
  const pid = String(post.id)
  const commentsScrollRef = useRef<HTMLDivElement>(null)
  const draftSyncRef = useRef<Record<string, string>>({})
  const [commentsFocused, setCommentsFocused] = useState(openCommentsOnMount)
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null)
  const isMobile = useMobileWebShellViewport()
  const isNativeIos = useIsNativeIos()
  const engagementSurface = socialDetailEngagementSurface(isNativeIos)
  const feedCommentsV2 = engagementSurface === "feed-v2"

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
    if (openCommentsOnMount) {
      setCommentsFocused(true)
      scrollCommentsIntoView()
    }
  }, [openCommentsOnMount, scrollCommentsIntoView])

  const imgSrc = profileWallImageSrc(post.image_url)
  const hasMedia = isRoomSharePost(post) || imgSrc != null
  const content =
    post.content != null && String(post.content).trim() !== ""
      ? String(post.content).trim()
      : null

  const splitMedia = isRoomSharePost(post) ? (
    <div className="flex h-full w-full items-center justify-center p-4">
      <FeedRoomShareCard
        post={post}
        viewerUserId={user?.id ?? null}
        className="w-full max-w-md"
      />
    </div>
  ) : imgSrc ? (
    <DetailModalImage
      src={imgSrc}
      imageCrop={post.image_crop}
      onClick={setLightboxUrl}
    />
  ) : null

  const showEngagementInPanel = detailModalEngagementInPanel(
    hasMedia,
    commentsFocused,
    isMobile
  )
  const metaOnLeft = detailModalMetaInLeftColumn(hasMedia, isMobile)

  const vaultRef = profileEngagementVaultRef(
    { contentType: "profile_post", contentID: pid },
    String(profile.id),
    user?.id
  )

  const engagementRow = (
    <PostInteractionsEngagement
      post={post}
      user={user}
      comments={comments}
      commentCount={comments.length}
      likeMeta={likeMeta}
      likeBusy={likeBusy}
      onToggleLike={() => onToggleLike()}
      onOpenComments={() => focusComments()}
      onSharePost={onSharePost ? () => onSharePost(post) : undefined}
      vaultContentRef={vaultRef}
      surface={engagementSurface}
    />
  )

  const postDetailMeta = (
    <div className={`${DETAIL_MODAL_MEDIA_DETAILS_CLASS} space-y-1`}>
      {content ? (
        <p className="whitespace-pre-wrap leading-relaxed text-[color:var(--tt-text)]">
          {content}
        </p>
      ) : null}
    </div>
  )

  const submitContext = useMemo(
    () => ({
      feedKind: "profile" as const,
      id: pid,
      user_id: String(profile.id),
      profileWallPostId: pid,
      profilePostId: pid,
      post,
    }),
    [pid, post, profile.id]
  )

  const splitPanel = (
    <MobileCommentFocusLayout
      commentsFocused={commentsFocused}
      mobileMediaBeforeHeader
      mobileMedia={
        hasMedia && !commentsFocused ? (
          <div className="flex flex-col">
            {splitMedia}
            {!showEngagementInPanel ? (
              <div className={DETAIL_MODAL_MEDIA_ACTIONS_WRAP_CLASS}>
                {engagementRow}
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
          metaLabel="Post"
          feedV2Kind="post"
          postedAt={post.created_at}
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
            <FeedPostMetaRow
              label="Post"
              labelClassName="font-medium text-[color:var(--tt-accent)]"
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
          target={feedCommentTarget(pid, submitContext)}
          user={user}
          comments={comments}
          commentSubmitting={commentSubmitting}
          draftSyncRef={draftSyncRef}
          listScrollRef={commentsScrollRef}
          feedV2={feedCommentsV2}
          onSubmitComment={async (
            _context,
            text,
            parentCommentId,
            retryTempId
          ) =>
            onSubmitComment(text, parentCommentId ?? null, retryTempId ?? null)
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
        ariaLabel="Post details"
        headerVariant="none"
        layout="split"
        backdropClassName="bg-black/75 backdrop-blur-md"
        onClose={onClose}
        splitMedia={splitMedia}
        splitMediaDetails={metaOnLeft ? postDetailMeta : undefined}
        splitMediaActions={!showEngagementInPanel ? engagementRow : undefined}
        splitPanel={splitPanel}
        suppressMobileSplitMedia
      />
      <ImageLightbox imageUrl={lightboxUrl} onClose={() => setLightboxUrl(null)} />
    </>
  )
}