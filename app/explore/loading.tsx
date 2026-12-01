import "./exploreV2Canvas.css"
import { SkeletonExplorePage } from "@/app/components/ui/skeletons"

export default function ExploreLoading() {
  return (
    <div
      data-tt-explore-v2
      className="tt-explore-v2-page min-h-[50vh] w-full px-3 py-4 md:px-6"
    >
      <div className="tt-explore-v2-desktop-inner">
        <SkeletonExplorePage />
      </div>
    </div>
  )
}