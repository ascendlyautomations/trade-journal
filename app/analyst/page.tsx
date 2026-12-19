"use client"

import { Suspense } from "react"
import { SkeletonAnalystPanel } from "../components/ui/skeletons"
import AnalystPageContent from "@/app/components/analyst/AnalystPageContent"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"

export default function AnalystPage() {
  return (
    <Suspense
      fallback={
        <main
          data-tt-analyst-v2
          data-tt-presentation-root=""
          data-tt-presentation-migrated=""
          className={`tt-analyst-v2-page tt-analyst-v2-page--workspace tt-analyst ${AUTH_PAGE_CONTAINER_CLASS} flex min-h-0 w-full flex-1 flex-col overflow-hidden lg:min-h-0`}
        >
          <SkeletonAnalystPanel count={4} />
        </main>
      }
    >
      <AnalystPageContent />
    </Suspense>
  )
}