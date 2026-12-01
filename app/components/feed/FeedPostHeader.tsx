"use client"

import { memo, type ReactNode } from "react"
import Link from "next/link"
import { ProfileAvatarImg } from "@/app/components/SafeProfileAvatar"
import { profilePath } from "@/lib/profileRoutes"
import FeedPostMetaRow from "./FeedPostMetaRow"
import { useIsNativeIos } from "@/lib/useIsNativeIos"
import {
  feedV2MetaKindFromLabel,
  type FeedV2MetaKind,
} from "@/lib/feedSocialCardPresentation"

type FeedPostHeaderProps = {
  userId: string
  avatarUrl: string | null
  username: string
  /** Content type label (Post, Trade, Reel, …). */
  metaLabel?: string
  metaLabelClassName?: string
  /** Published timestamp — post.created_at. */
  postedAt?: string | null
  metaSuffix?: ReactNode
  /** Custom metadata row (overrides metaLabel/postedAt). */
  meta?: ReactNode
  preview?: boolean
  /** Report / block overflow (non-owner). */
  trailing?: ReactNode
  /** Feed V2 social card shell (scoped styles in feedV2Canvas). */
  tradeV2?: boolean
  /** V2 meta label tone when tradeV2 (defaults from metaLabel). */
  feedV2Kind?: FeedV2MetaKind
}

function FeedPostHeader({
  userId,
  avatarUrl,
  username,
  metaLabel,
  metaLabelClassName,
  postedAt,
  metaSuffix,
  meta,
  preview = false,
  trailing,
  tradeV2 = false,
  feedV2Kind,
}: FeedPostHeaderProps) {
  const phoneWeb = !useIsNativeIos()
  const v2Kind =
    feedV2Kind ??
    (metaLabel ? feedV2MetaKindFromLabel(metaLabel) : ("trade" as const))
  const v2LabelClass =
    v2Kind === "copy"
      ? "tt-feed-v2-meta-label--copy"
      : v2Kind === "post"
        ? "tt-feed-v2-meta-label--post"
        : v2Kind === "achievement"
          ? "tt-feed-v2-meta-label--achievement"
          : v2Kind === "clip"
            ? "tt-feed-v2-meta-label--clip"
            : "tt-feed-v2-meta-label--trade"

  const metaRow =
    meta ??
    (metaLabel ? (
      <FeedPostMetaRow
        label={metaLabel}
        labelClassName={
          tradeV2
            ? `${metaLabelClassName ?? ""} ${v2LabelClass}`.trim()
            : metaLabelClassName
        }
        createdAt={postedAt}
        suffix={metaSuffix}
        tradeV2={tradeV2}
      />
    ) : null)

  const linkClassName = tradeV2
    ? `tt-feed-v2-trade-header-link${preview ? "" : ""}${
        phoneWeb ? " max-md:px-3 max-md:py-2" : ""
      }`
    : "flex min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors" +
      (preview ? "" : " hover:bg-white/5") +
      (phoneWeb ? " max-md:px-3 max-md:py-2" : "")

  const inner = (
    <>
      <ProfileAvatarImg
        src={avatarUrl}
        className={
          tradeV2
            ? `tt-feed-v2-trade-header-avatar h-10 w-10 shrink-0${
                phoneWeb ? " max-md:h-11 max-md:w-11" : ""
              }`
            : `h-10 w-10 shrink-0 ring-2 ring-white/10${
                phoneWeb ? " max-md:h-11 max-md:w-11" : ""
              }`
        }
      />
      <div className="min-w-0 flex-1">
        <p
          className={
            tradeV2
              ? "tt-feed-v2-trade-header-name truncate"
              : "truncate text-sm font-semibold text-white md:text-base"
          }
        >
          {username}
        </p>
        {metaRow ? (
          <div className={tradeV2 ? "tt-feed-v2-trade-header-meta" : undefined}>
            {metaRow}
          </div>
        ) : null}
      </div>
    </>
  )

  return (
    <div
      className={
        tradeV2
          ? "tt-feed-v2-trade-header"
          : "flex items-center border-b border-white/5"
      }
    >
      {preview ? (
        <div className={linkClassName}>{inner}</div>
      ) : (
        <Link
          href={profilePath({ username, id: userId })}
          prefetch={false}
          onClick={(e) => e.stopPropagation()}
          className={linkClassName}
        >
          {inner}
        </Link>
      )}
      {trailing ? (
        <div className="shrink-0 pr-2" onClick={(e) => e.stopPropagation()}>
          {trailing}
        </div>
      ) : null}
    </div>
  )
}

export default memo(FeedPostHeader)
