import type { ReactNode } from "react"
import { formatPostedTimestamp } from "@/lib/formatRelativeTime"

export type FeedPostMetaRowProps = {
  label: string
  createdAt?: string | null
  labelClassName?: string
  suffix?: ReactNode
  tradeV2?: boolean
}

/** Type label + published date (e.g. Post · 2h ago). */
export default function FeedPostMetaRow({
  label,
  createdAt,
  labelClassName = "font-medium text-sky-400/90",
  suffix,
  tradeV2 = false,
}: FeedPostMetaRowProps) {
  const timeLabel = createdAt ? formatPostedTimestamp(createdAt) : ""

  return (
    <p className="truncate text-xs">
      <span className={labelClassName}>{label}</span>
      {timeLabel ? (
        <>
          <span
            aria-hidden="true"
            className={`mx-1 ${tradeV2 ? "tt-feed-v2-meta-sep" : "text-gray-400"}`}
          >
            ·
          </span>
          <time
            dateTime={createdAt ?? undefined}
            className={tradeV2 ? undefined : "text-gray-400"}
          >
            {timeLabel}
          </time>
        </>
      ) : null}
      {suffix}
    </p>
  )
}
