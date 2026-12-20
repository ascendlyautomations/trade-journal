import { UtilityRouteLoadingShell } from "@/app/components/utility/UtilityRouteLoadingShell"
import { SkeletonReferralsPage } from "@/app/components/ui/skeletons"

export default function ReferralsLoading() {
  return (
    <UtilityRouteLoadingShell>
      <div className="mx-auto w-full max-w-5xl">
        <SkeletonReferralsPage />
      </div>
    </UtilityRouteLoadingShell>
  )
}