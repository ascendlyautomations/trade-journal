"use client"

import Link from "next/link"

type ActivityV2EmptyStateProps = {
  title: string
  description: string
  showFeedLink?: boolean
  onRetry?: () => void
}

export default function ActivityV2EmptyState({
  title,
  description,
  showFeedLink,
  onRetry,
}: ActivityV2EmptyStateProps) {
  return (
    <div
      className="rounded-xl border border-[var(--tt-border)] bg-[var(--tt-surface)] px-4 py-10 text-center"
      role="status"
    >
      <p className="text-base font-semibold text-[var(--tt-text)]">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--tt-text-muted)]">
        {description}
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="tt-activity-v2-btn mt-4"
        >
          Try again
        </button>
      ) : null}
      {showFeedLink ? (
        <Link href="/feed" className="tt-activity-v2-link mt-4 inline-block">
          Browse the feed →
        </Link>
      ) : null}
    </div>
  )
}