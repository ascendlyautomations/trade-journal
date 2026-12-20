"use client"

import "@/app/components/psychology/psychologyV2Canvas.css"
import CheckInDayDetail from "@/app/components/psychology/CheckInDayDetail"
import {
  PSYCHOLOGY_JOURNAL_EMPTY_DASHBOARD_TRADES,
  usePsychologyJournalInputs,
} from "@/lib/psychology/usePsychologyJournalInputs"
import { useUserProfile } from "@/lib/useUserProfile"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { useParams } from "next/navigation"

export default function CheckInDayPage() {
  useScrollPageTopOnMount()
  const params = useParams()
  const dateKey = String(params.dateKey ?? "")
  const { user } = useUserProfile()
  const { checkIns, trades, ready, setCheckIns, refresh } = usePsychologyJournalInputs(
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
          {!ready || !user?.id ? (
            <section className="tt-psych-v2-card">
              <p className="text-sm text-[color:var(--tt-text-secondary)]">Loading…</p>
            </section>
          ) : (
            <CheckInDayDetail
              userId={user.id}
              dateKey={dateKey}
              checkIns={checkIns}
              trades={trades}
              onCheckInSaved={(saved) => {
                setCheckIns((prev) => {
                  const rest = prev.filter((row) => row.checkInDate !== saved.checkInDate)
                  return [...rest, saved].sort((a, b) =>
                    b.checkInDate.localeCompare(a.checkInDate)
                  )
                })
                void refresh()
              }}
            />
          )}
        </div>
      </div>
    </main>
  )
}