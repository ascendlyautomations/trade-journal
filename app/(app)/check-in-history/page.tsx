"use client"

import "@/app/components/psychology/psychologyV2Canvas.css"
import "../trades/tradesV2Canvas.css"
import CheckInHistoryHome from "@/app/components/psychology/CheckInHistoryHome"
import {
  PSYCHOLOGY_JOURNAL_EMPTY_DASHBOARD_TRADES,
  usePsychologyJournalInputs,
} from "@/lib/psychology/usePsychologyJournalInputs"
import { useUserProfile } from "@/lib/useUserProfile"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"

export default function CheckInHistoryPage() {
  useScrollPageTopOnMount()
  const { user } = useUserProfile()
  const { checkIns, trades, ready, loadError, refresh } = usePsychologyJournalInputs(
    user?.id,
    PSYCHOLOGY_JOURNAL_EMPTY_DASHBOARD_TRADES
  )

  return (
    <main
      className="tt-psych-v2-page w-full"
      data-tt-psychology-v2=""
      data-tt-check-in-history-v2=""
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
    >
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        <div className="tt-psych-v2-page-stack">
          {!ready ? (
            <section className="tt-psych-v2-card">
              <p className="text-sm text-[color:var(--tt-text-secondary)]">Loading history…</p>
            </section>
          ) : (
            <CheckInHistoryHome
              checkIns={checkIns}
              trades={trades}
              loadError={loadError}
              onRetry={() => void refresh()}
            />
          )}
        </div>
      </div>
    </main>
  )
}