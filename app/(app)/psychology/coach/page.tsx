"use client"

import Link from "next/link"
import "@/app/components/psychology/psychologyCoachV2Canvas.css"
import "../../trades/tradesV2Canvas.css"
import PsychologyCoachChat from "@/app/components/psychology/PsychologyCoachChat"
import PsychologyCoachV2ContextPanel from "@/app/components/psychology/PsychologyCoachV2ContextPanel"
import PsychologyCoachEntitlementGate from "@/app/components/psychology/PsychologyCoachEntitlementGate"
import PsychologyAnalyticsV2ScopeToolbar from "@/app/components/psychology/PsychologyAnalyticsV2ScopeToolbar"
import { usePsychologyAnalyticsScopeHydration } from "@/lib/psychology/usePsychologyAnalyticsScopeHydration"
import { usePsychologyCoachRecovery } from "@/lib/aiCoach/usePsychologyCoachRecovery"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"

function PsychologyCoachPageContent() {
  useScrollPageTopOnMount()
  const {
    ready,
    loadError,
    facts,
    prefs,
    applyPrefs,
    accounts,
    copyGroups,
    isPro,
  } = usePsychologyAnalyticsScopeHydration()
  const coachRecovery = usePsychologyCoachRecovery(facts?.factsHash)

  if (!ready) {
    return (
      <section className="tt-psych-coach-v2-card" data-testid="psychologyCoach.loading">
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          Loading psychology coach…
        </p>
      </section>
    )
  }

  if (loadError) {
    return (
      <section className="tt-psych-coach-v2-card" data-testid="psychologyCoach.error">
        <p className="text-sm text-[color:var(--tt-negative)]">
          {loadError}{" "}
          <Link href="/psychology/analytics" className="tt-psych-coach-v2-link underline">
            Psychology Analytics
          </Link>
        </p>
      </section>
    )
  }

  if (!facts) {
    return (
      <div className="tt-psych-coach-v2-stack">
        <PsychologyAnalyticsV2ScopeToolbar
          prefs={prefs}
          onPrefsChange={applyPrefs}
          accounts={accounts}
          isPro={isPro}
          copyGroups={copyGroups}
          toolbarVariant="coach"
        />
        <section className="tt-psych-coach-v2-card text-center" data-testid="psychologyCoach.unavailable">
          <p className="font-medium text-[color:var(--tt-text)]">Coach unavailable</p>
          <p className="mt-2 text-sm text-[color:var(--tt-text-muted)]">
            Log trades and daily check-ins to unlock coaching from your journal data.
          </p>
        </section>
      </div>
    )
  }

  return (
    <div className="tt-psych-coach-v2-stack tt-psych-coach-v2-stack--fill">
      <PsychologyAnalyticsV2ScopeToolbar
        prefs={prefs}
        onPrefsChange={applyPrefs}
        accounts={accounts}
        isPro={isPro}
        copyGroups={copyGroups}
        toolbarVariant="coach"
      />
      <div className="tt-psych-coach-v2-workspace">
        <div className="tt-psych-coach-v2-workspace-main">
          {coachRecovery.loading ? (
            <section
              className="tt-psych-coach-v2-card tt-psych-coach-v2-chat-shell tt-psych-coach-v2-chat-shell--workspace"
              data-testid="psychologyCoach.recoveryLoading"
            >
              <p className="text-sm text-[color:var(--tt-text-muted)] p-4">
                Checking for a saved coach conversation…
              </p>
            </section>
          ) : (
            <PsychologyCoachChat
              key={`${facts.factsHash}:${coachRecovery.conversationId ?? "new"}`}
              variant="v2"
              layout="workspace"
              showScopeHeader={false}
              facts={facts}
              scopePrefs={prefs}
              copyGroups={copyGroups}
              initialConversationId={coachRecovery.conversationId}
              initialMessages={coachRecovery.messages}
            />
          )}
        </div>
        <PsychologyCoachV2ContextPanel facts={facts} />
      </div>
    </div>
  )
}

export default function PsychologyCoachPage() {
  return (
    <main
      className="tt-psych-coach-v2-page w-full"
      data-tt-psychology-coach-v2=""
      data-tt-presentation-root=""
      data-tt-presentation-migrated=""
    >
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        <PsychologyCoachEntitlementGate>
          <PsychologyCoachPageContent />
        </PsychologyCoachEntitlementGate>
      </div>
    </main>
  )
}