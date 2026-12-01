import "./leaderboardV2Canvas.css"
import { SkeletonLeaderboardPage } from "@/app/components/ui/skeletons"

export default function LeaderboardLoading() {
  return (
    <div
      data-tt-leaderboard-v2
      className="tt-leaderboard-v2-page min-h-[50vh] w-full px-3 py-4 md:px-6"
    >
      <div className="tt-leaderboard-v2-inner">
        <SkeletonLeaderboardPage />
      </div>
    </div>
  )
}