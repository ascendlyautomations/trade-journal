"use client"

import {
  EXPLORE_V2_SECTION_SUB_CLASS,
  EXPLORE_V2_SECTION_TITLE_CLASS,
} from "@/lib/exploreUi"

type Props = {
  title: string
  subtitle?: string
  titleId?: string
  viewAllLabel?: string
  onViewAll?: () => void
}

export default function ExploreDiscoverSectionHead({
  title,
  subtitle,
  titleId,
  viewAllLabel = "View all",
  onViewAll,
}: Props) {
  return (
    <div className="tt-explore-v2-section-head mb-3 flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 id={titleId} className={EXPLORE_V2_SECTION_TITLE_CLASS}>
          {title}
        </h2>
        {subtitle ? (
          <p className={EXPLORE_V2_SECTION_SUB_CLASS}>{subtitle}</p>
        ) : null}
      </div>
      {onViewAll ? (
        <button
          type="button"
          onClick={onViewAll}
          className="tt-explore-v2-link-btn shrink-0"
        >
          {viewAllLabel}
        </button>
      ) : null}
    </div>
  )
}