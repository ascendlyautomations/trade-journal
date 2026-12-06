"use client"

import Link from "next/link"
import "@/app/components/psychology/psychologyCoachV2Canvas.css"
import PsychologyCoachChat from "@/app/components/psychology/PsychologyCoachChat"
import PsychologyProGate from "@/app/components/psychology/PsychologyProGate"
import PsychologyCoachV2Assessment from "@/app/components/psychology/PsychologyCoachV2Assessment"
import PsychologyCoachV2RelatedLinks from "@/app/components/psychology/PsychologyCoachV2RelatedLinks"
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
    scopeLabel,
    scope,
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
          scopeLabel={scopeLabel ?? scope?.label ?? null}
        />
        <section className="tt-psych-coach-v2-card text-center" data-testid="psychologyCoach.unavailable">
          <p className="font-medium text-[color:var(--tt-text)]">Coach unavailable</p>
          <p className="mt-2 text-sm text-[color:var(--tt-text-muted)]">
            Log trades and daily check-ins to unlock coaching from your journal data.
          </p>
          <Link
            href="/psychology/analytics"
            className="tt-psych-coach-v2-link mt-4 inline-block text-sm font-semibold"
          >
            Open Psychology Analytics
          </Link>
        </section>
        <PsychologyCoachV2RelatedLinks />
      </div>
    )
  }

  return (
    <div className="tt-psych-coach-v2-stack">
      <PsychologyAnalyticsV2ScopeToolbar
        prefs={prefs}
        onPrefsChange={applyPrefs}
        accounts={accounts}
        isPro={isPro}
        copyGroups={copyGroups}
        scopeLabel={scopeLabel ?? scope?.label ?? null}
      />
      <PsychologyCoachV2Assessment facts={facts} />
      <section>
        <h2 className="tt-psych-coach-v2-section-title mb-2 px-0.5">Ask your coach</h2>
        <p className="mb-2 text-xs text-[color:var(--tt-text-muted)]">
          Follow-up questions use your scoped journal facts. Saved threads for this scope
          are restored when available; new sends use the existing Psychology Coach API only.
        </p>
        {coachRecovery.loading ? (
          <section
            className="tt-psych-coach-v2-card"
            data-testid="psychologyCoach.recoveryLoading"
          >
            <p className="text-sm text-[color:var(--tt-text-muted)]">
              Checking for a saved coach conversation…
            </p>
          </section>
        ) : (
          <PsychologyCoachChat
            key={`${facts.factsHash}:${coachRecovery.conversationId ?? "new"}`}
            variant="v2"
            showScopeHeader={false}
            facts={facts}
            scopePrefs={prefs}
            copyGroups={copyGroups}
            initialConversationId={coachRecovery.conversationId}
            initialMessages={coachRecovery.messages}
          />
        )}
      </section>
      <PsychologyCoachV2RelatedLinks />
    </div>
  )
}

export default function PsychologyCoachPage() {
  return (
    <main className="tt-psych-coach-v2-page w-full" data-tt-psychology-coach-v2="">
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        <PsychologyProGate variant="v2">
          <PsychologyCoachPageContent />
        </PsychologyProGate>
      </div>
    </main>
  )
}