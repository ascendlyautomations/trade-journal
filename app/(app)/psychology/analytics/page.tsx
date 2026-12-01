"use client"

import Link from "next/link"
import { useSearchParams } from "next/navigation"
import "@/app/components/psychology/psychologyV2Canvas.css"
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
import PsychologyAnalyticsV2ScopeToolbar from "@/app/components/psychology/PsychologyAnalyticsV2ScopeToolbar"
import { showsPsychologyInsightsRequirement } from "@/lib/psychology/unlockProgress"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useEffect } from "react"
import TradingPreferenceDiscovery from "@/app/components/analytics/TradingPreferenceDiscovery"
import { useUserProfile } from "@/lib/useUserProfile"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import PsychologyCoachEntryLink from "@/app/components/psychology/PsychologyCoachEntryLink"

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
    return (
      <section className="tt-psych-v2-card" data-testid="psychologyAnalytics.loading">
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          Loading psychology analytics…
        </p>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="tt-psych-v2-card" data-testid="psychologyAnalytics.error">
        <p className="text-sm text-[color:var(--tt-negative)]">
          {loadError}{" "}
          <Link href="/dashboard" className="tt-psych-v2-link underline">
            Back to Dashboard
          </Link>
        </p>
      </section>
    )
  }

  if (!report) {
    return (
      <section className="tt-psych-v2-card text-center" data-testid="psychologyAnalytics.empty">
        <p className="font-medium text-[color:var(--tt-text)]">No analytics yet</p>
        <div className="mx-auto mt-4 max-w-md text-left">
          <TradingPreferenceDiscovery
            userId={user?.id}
            hasTrade={journalTrades.length > 0}
            tradesReady={ready}
            surface="analytics"
          />
        </div>
        <p className="mt-2 text-sm text-[color:var(--tt-text-muted)]">
          Log trades and daily check-ins to build your psychology analytics.
        </p>
        <Link href="/dashboard" className="tt-psych-v2-link mt-4 inline-block text-sm font-semibold">
          Go to Dashboard
        </Link>
      </section>
    )
  }

  const sectionFocus =
    highlight ?? getPsychologySession().highlightedSectionID ?? null
  const showsRequirement = unlock ? showsPsychologyInsightsRequirement(unlock) : false

  return (
  <div className="tt-psych-v2-page-stack">
      <TradingPreferenceDiscovery
        userId={user?.id}
        hasTrade={journalTrades.length > 0}
        tradesReady={ready}
        surface="analytics"
      />
      <div className="tt-psych-v2-page-actions">
        {showsRequirement && unlock ? (
          <p
            className="text-xs tabular-nums text-[color:var(--tt-text-muted)]"
            data-testid="psychologyAnalytics.progress"
          >
            Deeper report comparisons: check-in days{" "}
            {displayCheckInDayCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
            {" · "}
            trades {displayTradeCountForGate(unlock)}/{PSYCHOLOGY_INSIGHTS_REQUIRED_COUNT}
          </p>
        ) : (
          <span />
        )}
        <PsychologyCoachEntryLink variant="v2" className="hidden md:inline-flex" />
      </div>
      <PsychologyAnalyticsDetail
        variant="v2"
        report={report}
        summary={summary}
        highlightedSectionID={sectionFocus}
        journalTrades={journalTrades}
        checkIns={checkIns}
        scopeLabel={scopeLabel ?? scope?.label ?? null}
        behavioralPatternCards={behavioralPatternCards}
        scopePsychologyMetrics={scopePsychologyMetrics}
        coachAction={<PsychologyCoachEntryLink variant="v2" className="w-full md:hidden" />}
        filterRow={
          <PsychologyAnalyticsV2ScopeToolbar
            prefs={prefs}
            onPrefsChange={applyPrefs}
            accounts={accounts}
            isPro={isPro}
            copyGroups={copyGroups}
            scopeLabel={scopeLabel ?? scope?.label ?? null}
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
    <main className="tt-psych-v2-page w-full" data-tt-psychology-v2="">
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        <PsychologyProGate variant="v2">
          <PsychologyAnalyticsPageContent />
        </PsychologyProGate>
      </div>
    </main>
  )
}