import { UtilityRouteLoadingShell } from "@/app/components/utility/UtilityRouteLoadingShell"
import { SkeletonTradeCard } from "@/app/components/ui/skeletons"
import Skeleton from "@/app/components/ui/Skeleton"

export default function ReviewLoading() {
  return (
    <UtilityRouteLoadingShell>
      <div className="mx-auto w-full max-w-[1600px] space-y-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-10 w-full max-w-md" />
        <div className="grid gap-4 md:grid-cols-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <SkeletonTradeCard key={i} />
          ))}
        </div>
      </div>
    </UtilityRouteLoadingShell>
  )
}