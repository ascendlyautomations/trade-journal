"use client"

import { memo, type ReactNode } from "react"
import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import FeedPostMetaRow from "@/app/components/feed/FeedPostMetaRow"
import { profilePath } from "@/lib/profileRoutes"
import {
  feedV2MetaKindFromLabel,
  type FeedV2MetaKind,
} from "@/lib/feedSocialCardPresentation"

export type SocialDetailAuthorHeaderProps = {
  userId: string
  avatarUrl: string | null
  username: string
  metaLabel: string
  metaLabelClassName?: string
  feedV2Kind?: FeedV2MetaKind
  postedAt?: string | null
  metaSuffix?: ReactNode
  /** Owner / report menus — left of close. */
  trailing?: ReactNode
  headerAccessory?: ReactNode
  onClose: () => void
  preview?: boolean
}

function SocialDetailAuthorHeader({
  userId,
  avatarUrl,
  username,
  metaLabel,
  metaLabelClassName,
  feedV2Kind,
  postedAt,
  metaSuffix,
  trailing,
  headerAccessory,
  onClose,
  preview = false,
}: SocialDetailAuthorHeaderProps) {
  const v2Kind = feedV2Kind ?? feedV2MetaKindFromLabel(metaLabel)
  const v2LabelClass =
    v2Kind === "copy"
      ? "tt-social-detail-meta-label--copy"
      : v2Kind === "post"
        ? "tt-social-detail-meta-label--post"
        : v2Kind === "achievement"
          ? "tt-social-detail-meta-label--achievement"
          : v2Kind === "clip"
            ? "tt-social-detail-meta-label--clip"
            : "tt-social-detail-meta-label--trade"

  const metaRow = (
    <FeedPostMetaRow
      label={metaLabel}
      labelClassName={`${metaLabelClassName ?? ""} ${v2LabelClass}`.trim()}
      createdAt={postedAt}
      suffix={metaSuffix}
      tradeV2
    />
  )

  const identity = (
    <>
      <ProfileAvatarImg
        src={avatarUrl}
        className="tt-social-detail-author-avatar h-10 w-10 shrink-0"
      />
      <div className="min-w-0 flex-1">
        <p className="tt-social-detail-author-name truncate">{username}</p>
        <div className="tt-social-detail-author-meta">{metaRow}</div>
      </div>
    </>
  )

  return (
    <div className="tt-social-detail-author-header flex shrink-0 items-center gap-2 border-b border-[color:var(--tt-border)] pr-2">
      {preview ? (
        <div className="tt-social-detail-author-link flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4">
          {identity}
        </div>
      ) : (
        <Link
          href={profilePath({ username, id: userId })}
          prefetch={false}
          onClick={(e) => e.stopPropagation()}
          className="tt-social-detail-author-link flex min-w-0 flex-1 items-center gap-3 py-2.5 pl-4 transition-colors hover:bg-[color:var(--tt-surface-hover)]"
        >
          {identity}
        </Link>
      )}
      <div
        className="flex shrink-0 items-center gap-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        {trailing}
        {headerAccessory}
        <ModalCloseButton onClick={onClose} className="shrink-0" />
      </div>
    </div>
  )
}

export default memo(SocialDetailAuthorHeader)