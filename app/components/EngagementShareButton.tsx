"use client"

import type { MouseEvent } from "react"

export const ENGAGEMENT_SHARE_BUTTON_CLASS =
  "tt-mobile-web-hit flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/5 text-gray-300 transition hover:bg-white/10 hover:text-white"

export const FEED_V2_ENGAGEMENT_SHARE_BUTTON_CLASS =
  "tt-feed-v2-engagement-btn tt-feed-v2-engagement-btn--icon-only"

export const PROFILE_V2_ENGAGEMENT_SHARE_BUTTON_CLASS =
  "tt-profile-v2-engagement-btn tt-profile-v2-engagement-btn--icon-only"

export const PROFILE_HEADER_SHARE_BUTTON_CLASS =
  "tt-profile-v2-header-icon-btn"

type EngagementShareButtonProps = {
  onClick: (e: MouseEvent<HTMLButtonElement>) => void
  ariaLabel?: string
  title?: string
  disabled?: boolean
  className?: string
  /** `profileHeader` — compact icon control on profile header (semantic tokens). */
  appearance?: "default" | "profileHeader"
}

/** Share control — same icon/size as feed detail modals (Posts, Clips, Achievements). */
export default function EngagementShareButton({
  onClick,
  ariaLabel = "Share",
  title,
  disabled = false,
  className = "",
  appearance = "default",
}: EngagementShareButtonProps) {
  const rootClass =
    appearance === "profileHeader"
      ? PROFILE_HEADER_SHARE_BUTTON_CLASS
      : ENGAGEMENT_SHARE_BUTTON_CLASS

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`${rootClass} ${className}`.trim()}
      aria-label={ariaLabel}
      title={title ?? ariaLabel}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        aria-hidden
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M12 16V4m0 0l-4 4m4-4l4 4M4 20h16"
        />
      </svg>
    </button>
  )
}
