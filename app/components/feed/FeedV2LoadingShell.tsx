import { SkeletonFeedPage } from "@/app/components/ui/skeletons"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { MOBILE_WEB_SOCIAL_PAGE_SHELL } from "@/lib/mobileWebPageSurface"

/**
 * Feed route loading / Suspense fallback — matches `FeedPageContent` root (`data-tt-feed-v2`).
 */
export default function FeedV2LoadingShell() {
  return (
    <div
      data-tt-feed-v2
      data-tt-native-surface="feed"
      className={`tt-feed-v2-page w-full ${MOBILE_WEB_SOCIAL_PAGE_SHELL}`}
      aria-busy="true"
      aria-label="Loading feed"
    >
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        <div className="tt-feed-v2-page-stack w-full min-w-0 px-3 py-3 lg:px-0 lg:py-4">
          <SkeletonFeedPage />
        </div>
      </div>
    </div>
  )
}