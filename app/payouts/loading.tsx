import { UtilityRouteLoadingShell } from "@/app/components/utility/UtilityRouteLoadingShell"
import { SkeletonPayoutsPage } from "@/app/components/ui/skeletons"

export default function PayoutsLoading() {
  return (
    <UtilityRouteLoadingShell>
      <div className="mx-auto w-full max-w-5xl">
        <SkeletonPayoutsPage />
      </div>
    </UtilityRouteLoadingShell>
  )
}