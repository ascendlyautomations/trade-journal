"use client"

import { Suspense, useCallback, useEffect, useState } from "react"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { DAILY_CHECK_IN_QUERY_PARAM } from "@/lib/dailyCheckIn/constants"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { isDemoUserId } from "@/lib/demo/constants"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { notifyGettingStartedChecklistMaybeCompleted } from "@/lib/gettingStartedProgressSync"
import { supabase } from "@/lib/supabaseClient"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { upsertDailyCheckIn } from "@/lib/dailyCheckIn/repository"
import {
  draftFromCheckIn,
  emptyCheckInDraft,
  type TraderDailyCheckInDraft,
} from "@/lib/dailyCheckIn/types"
import { validateCheckInDraft } from "@/lib/dailyCheckIn/validation"
import { requestDailyCheckInNetworkRefresh } from "@/lib/dailyCheckIn/sessionCache"
import { useTodayDailyCheckIn } from "@/lib/dailyCheckIn/useTodayDailyCheckIn"
import DailyCheckInModal from "./DailyCheckInModal"
import {
  dashV2QuickActionCard,
  dashV2QuickActionChevron,
  dashV2QuickActionDesc,
  dashV2QuickActionIconWrap,
  dashV2QuickActionTitle,
} from "@/app/components/dashboard/v2/dashboardV2Styles"

type DailyCheckInSectionProps = {
  userId: string
}

const quickActionCardClass = `tt-dash-checkin ${dashV2QuickActionCard}`

export function DailyCheckInSectionSkeleton() {
  return (
    <div
      className={`tt-dash-checkin ${dashV2QuickActionCard} animate-pulse`}
      aria-hidden
    />
  )
}

export default function DailyCheckInSection({
  userId,
}: DailyCheckInSectionProps) {
  const {
    dateKey,
    checkIn,
    isReady,
    loadError,
    isCompletedToday,
    applySaved,
    refresh,
  } = useTodayDailyCheckIn(userId)

  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<TraderDailyCheckInDraft>(() =>
    emptyCheckInDraft(dateKey)
  )
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [formEpoch, setFormEpoch] = useState(0)

  const searchParams = useSearchParams()
  const router = useRouter()
  const pathname = usePathname()

  const seedAndOpen = useCallback(() => {
    setDraft(
      checkIn && checkIn.checkInDate === dateKey
        ? draftFromCheckIn(checkIn)
        : emptyCheckInDraft(dateKey)
    )
    setSaveError(null)
    setFormEpoch((value) => value + 1)
    setOpen(true)
  }, [checkIn, dateKey])

  useEffect(() => {
    if (!isReady) return
    if (searchParams.get(DAILY_CHECK_IN_QUERY_PARAM) !== "1") return
    seedAndOpen()
    const next = new URLSearchParams(searchParams.toString())
    next.delete(DAILY_CHECK_IN_QUERY_PARAM)
    const qs = next.toString()
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false })
  }, [isReady, pathname, router, searchParams, seedAndOpen])

  async function handleSave() {
    if (isExploreWriteBlocked() || isDemoUserId(userId)) {
      requestDemoSignup("save")
      return
    }

    const nextDraft = { ...draft, checkInDate: dateKey }
    const message = validateCheckInDraft(nextDraft)
    if (message) {
      setSaveError(message)
      return
    }

    setSaving(true)
    setSaveError(null)
    try {
      const saved = await upsertDailyCheckIn(supabase, userId, nextDraft)
      applySaved(saved)
      requestDailyCheckInNetworkRefresh()
      setOpen(false)
      notifyGettingStartedChecklistMaybeCompleted()
    } catch (error) {
      setSaveError(toUserFacingErrorMessage(error))
    } finally {
      setSaving(false)
    }
  }

  if (!isReady && !checkIn) {
    return <DailyCheckInSectionSkeleton />
  }

  const subtitle = loadError && !checkIn
    ? "Couldn't load today's check-in"
    : isCompletedToday
      ? "Completed today"
      : "Log how you're feeling today"

  return (
    <div className="min-w-0">
      <button
        type="button"
        className={quickActionCardClass}
        data-testid="dailyCheckIn.card"
        onClick={() => {
          if (loadError && !checkIn) {
            void refresh()
            return
          }
          seedAndOpen()
        }}
      >
        <span
          className={`${dashV2QuickActionIconWrap} ${
            isCompletedToday
              ? "border-[color:var(--tt-positive)]/35 text-[color:var(--tt-positive)]"
              : ""
          }`}
          aria-hidden
        >
          {isCompletedToday ? (
            <span className="text-xl font-semibold leading-none">✓</span>
          ) : (
            <span className="text-[22px] leading-none">☀</span>
          )}
        </span>
        <span className="min-w-0 flex-1">
          <h2 className={dashV2QuickActionTitle}>Daily Check-In</h2>
          <p className={dashV2QuickActionDesc}>{subtitle}</p>
        </span>
        <QuickActionChevron />
      </button>

      {open ? (
        <DailyCheckInModal
          key={`${dateKey}:${formEpoch}`}
          open={open}
          dateKey={dateKey}
          draft={draft}
          onDraftChange={setDraft}
          saving={saving}
          errorMessage={saveError}
          historyHref="/check-in-history"
          onClose={() => {
            if (saving) return
            setOpen(false)
          }}
          onSave={() => void handleSave()}
        />
      ) : null}
    </div>
  )
}

function QuickActionChevron() {
  return (
    <svg
      viewBox="0 0 20 20"
      aria-hidden
      className={dashV2QuickActionChevron}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M7 5l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function DailyCheckInDashboardSlot({ userId }: { userId: string }) {
  return (
    <Suspense fallback={<DailyCheckInSectionSkeleton />}>
      <DailyCheckInSection userId={userId} />
    </Suspense>
  )
}
