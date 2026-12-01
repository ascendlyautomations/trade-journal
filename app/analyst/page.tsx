"use client"

import { Suspense } from "react"
import { SkeletonAnalystPanel } from "../components/ui/skeletons"
import AnalystPageContent from "@/app/components/analyst/AnalystPageContent"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"

export default function AnalystPage() {
  return (
    <Suspense
      fallback={
        <div
          data-tt-analyst-v2
          className={`tt-analyst-v2-page tt-analyst ${AUTH_PAGE_CONTAINER_CLASS}`}
        >
          <SkeletonAnalystPanel count={4} />
        </div>
      }
    >
      <AnalystPageContent />
    </Suspense>
  )
}