"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import PsychologyAnalyticsDetail from "@/app/components/psychology/PsychologyAnalyticsDetail"
import {
  displayCheckInDayCountForGate,
  displayTradeCountForGate,
  PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT,
} from "@/lib/psychology/unlockProgress"
import PsychologyProGate from "@/app/components/psychology/PsychologyProGate"
import {
  focusPsychologySection,
  getPsychologySession,
} from "@/lib/psychology/psychologySessionStore"
import { usePsychologyAnalyticsScopeHydration } from "@/lib/psychology/usePsychologyAnalyticsScopeHydration"
import PsychologyAnalyticsScopeFilters from "@/app/components/psychology/PsychologyAnalyticsScopeFilters"
import { showsPsychologyInsightsRequirement } from "@/lib/psychology/unlockProgress"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { MOBILE_WEB_NEUTRAL_PAGE_BG } from "@/lib/mobileWebPageSurface"
import { useEffect } from "react"
import TradingPreferenceDiscovery from "@/app/components/analytics/TradingPreferenceDiscovery"
import { useUserProfile } from "@/lib/useUserProfile"

function PsychologyAnalyticsPageContent() {
  useScrollPageTopOnMount()
  const searchParams = useSearchParams()
  const highlight = searchParams.get("section")?.trim() || null
  const {
    ready,
    loadError,
    report,
    summary,
    unlock,
    journalTrades,
    checkIns,
    scope,
    scopeLabel,
    prefs,
    applyPrefs,
    accounts,
    copyGroups,
    behavioralPatternCards,
    scopePsychologyMetrics,
    isPro,
  } = usePsychologyAnalyticsScopeHydration()
  const { user } = useUserProfile()

  useEffect(() => {
    if (highlight) {
      focusPsychologySection(highlight)
    }
  }, [highlight])

  if (!ready) {
    return <p className="text-sm text-gray-400">Loading psychology analytics…</p>
  }

  if (loadError) {
    return (
      <p className="text-sm text-red-400">
        {loadError}{" "}
        <Link href="/dashboard" className="underline">
          Back to Dashboard
        </Link>
      </p>
    )
  }

  if (!report) {
    return (
      <div className="rounded-xl border border-white/10 bg-white/5 p-8 text-center max-md:p-5">
        <p className="font-medium text-white">No analytics yet</p>
        <div className="mx-auto mt-4 max-w-md text-left">
          <TradingPreferenceDiscovery
            userId={user?.id}
            hasTrade={journalTrades.length > 0}
            tradesReady={ready}
            surface="analytics"
          />
        </div>
        <p className="mt-2 text-sm text-gray-500">
          Log trades and daily check-ins to build your psychology analytics.
        </p>
        <Link
          href="/dashboard"
          className="mt-4 inline-block text-sm font-medium text-blue-400"
        >
          Go to Dashboard
        </Link>
      </div>
    )
  }

  const sectionFocus =
    highlight ?? getPsychologySession().highlightedSectionID ?? null
  const showsRequirement = unlock ? showsPsychologyInsightsRequirement(unlock) : false

  return (
    <div className="space-y-6 max-md:space-y-3">
      <TradingPreferenceDiscovery
        userId={user?.id}
        hasTrade={journalTrades.length > 0}
        tradesReady={ready}
        surface="analytics"
      />
      {showsRequirement && unlock ? (
        <p
          className="text-xs tabular-nums text-gray-500"
          data-testid="psychologyAnalytics.progress"
        >
          Deeper report comparisons: check-in days{" "}
          {displayCheckInDayCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
          {" · "}
          trades {displayTradeCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
        </p>
      ) : null}
      <PsychologyAnalyticsDetail
        report={report}
        summary={summary}
        highlightedSectionID={sectionFocus}
        journalTrades={journalTrades}
        checkIns={checkIns}
        scopeLabel={scopeLabel ?? scope?.label ?? null}
        behavioralPatternCards={behavioralPatternCards}
        scopePsychologyMetrics={scopePsychologyMetrics}
        filterRow={
          <PsychologyAnalyticsScopeFilters
            prefs={prefs}
            onPrefsChange={applyPrefs}
            accounts={accounts}
            isPro={isPro}
            copyGroups={copyGroups}
            onRequestCopyGroups={() => {
              /* copy groups load when account picker opens */
            }}
          />
        }
      />
    </div>
  )
}

export default function PsychologyAnalyticsPage() {
  return (
    <main
      className={`tt-psych-experience w-full py-8 md:py-10 max-md:px-3 max-md:py-3 ${MOBILE_WEB_NEUTRAL_PAGE_BG}`}
    >
      <div className="mx-auto w-full min-w-0 max-w-[1600px] md:px-6 xl:px-8 2xl:px-12 max-md:px-3">
        <div className="mx-auto max-w-2xl">
          <div className="mb-6 flex items-center gap-3 max-md:hidden">
            <Link href="/dashboard" className="text-sm text-blue-400 hover:text-blue-300">
              ← Dashboard
            </Link>
          </div>
          <h1 className="mb-6 text-2xl font-semibold text-blue-200 max-md:hidden">
            Psychology Analytics
          </h1>
          <PsychologyProGate>
            <PsychologyAnalyticsPageContent />
          </PsychologyProGate>
        </div>
      </div>
    </main>
  )
}
