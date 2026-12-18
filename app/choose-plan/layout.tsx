import type { Metadata } from "next"
import type { ReactNode } from "react"
import { CHOOSE_PLAN_PAGE_METADATA } from "@/lib/seoAppPages"
import "../utilityDesktopTheme.css"

export const metadata: Metadata = CHOOSE_PLAN_PAGE_METADATA

/**
 * Post-auth plan selection for Google signups — standalone flow (no app navbar).
 */
export default function ChoosePlanLayout({ children }: { children: ReactNode }) {
  return (
    <div className="tt-phase4-dark tt-auth-flow-page min-h-[var(--app-viewport-height,100dvh)] w-full">
      {children}
    </div>
  )
}