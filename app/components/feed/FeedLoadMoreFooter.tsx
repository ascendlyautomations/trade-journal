"use client"

import { memo } from "react"

type FeedLoadMoreFooterProps = {
  loading: boolean
  hasMore: boolean
  onLoadMore: () => void
}

function FeedLoadMoreFooter({ loading, hasMore, onLoadMore }: FeedLoadMoreFooterProps) {
  return (
    <>
      {loading ? (
        <p className="tt-feed-v2-load-more-hint">Loading more posts…</p>
      ) : null}

      {hasMore && !loading ? (
        <div className="mt-4 flex justify-center">
          <button
            type="button"
            onClick={() => void onLoadMore()}
            className="tt-feed-v2-load-more-btn"
          >
            View More
          </button>
        </div>
      ) : null}
    </>
  )
}

export default memo(FeedLoadMoreFooter)
