"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import "@/app/components/scorecard/scorecardV2Canvas.css"
import ScorecardRulesPageView from "@/app/components/scorecard/ScorecardRulesPageView"
import ScorecardRulesScopeToolbar from "@/app/components/scorecard/ScorecardRulesScopeToolbar"
import { AUTH_PAGE_CONTAINER_CLASS } from "@/lib/authenticatedPageShell"
import { resolveScorecardScopeFilters } from "@/lib/scorecard/resolveScorecardScopeFilters"
import {
  writeScorecardLastScope,
  type ScorecardScopeFilters,
} from "@/lib/scorecard/scorecardSessionStore"
import { useScorecardPageHydration } from "@/lib/scorecard/useScorecardPageHydration"
import { useScrollPageTopOnMount } from "@/lib/useScrollPageTopOnMount"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { usePhoneWebTouchTarget } from "@/lib/usePhoneWebTouchTarget"
import { useCachedAccounts } from "@/lib/useAppDataCache"
import { shouldFetchCopyTradingGroupsForFilter } from "@/lib/tradeAccountSelection"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"

function ScorecardStateCard({
  testId,
  children,
}: {
  testId: string
  children: ReactNode
}) {
  return (
    <section className="tt-scorecard-v2-card" data-testid={testId}>
      {children}
    </section>
  )
}

export default function ScorecardRulesPage() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const phoneWeb = usePhoneWebTouchTarget()
  const { user, profile } = useUserProfile()
  const { proFeatureUnlocked } = useProGate(profile)
  const [scopeFilters, setScopeFilters] = useState<ScorecardScopeFilters>(() =>
    resolveScorecardScopeFilters()
  )

  const hydration = useScorecardPageHydration(user?.id, scopeFilters)
  const { accounts: accountRows } = useCachedAccounts(user?.id)

  const { copyGroups } = useCopyTradingGroups(
    user?.id,
    shouldFetchCopyTradingGroupsForFilter(false, scopeFilters.accountFilter)
  )

  const onScopeChange = useCallback((patch: Partial<ScorecardScopeFilters>) => {
    setScopeFilters((prev) => {
      const next = { ...prev, ...patch }
      writeScorecardLastScope(next)
      return next
    })
  }, [])

  const accounts = useMemo(
    () => accountRows as DashboardAccountRow[],
    [accountRows]
  )

  const shell = (children: ReactNode) => (
    <div
      className="tt-scorecard-v2-page min-h-screen"
      data-tt-scorecard-v2=""
    >
      <div className={AUTH_PAGE_CONTAINER_CLASS}>
        {phoneWeb ? (
          <button
            type="button"
            onClick={() => router.push("/dashboard")}
            className="tt-scorecard-v2-link mb-4"
          >
            ← Dashboard
          </button>
        ) : null}
        {children}
      </div>
    </div>
  )

  if (hydration.status === "loading" && !hydration.result) {
    return shell(
      <ScorecardStateCard testId="scorecard.page.loading">
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          Loading trades and check-ins for your scope…
        </p>
        <div className="mt-4 h-2 w-48 animate-pulse rounded-full bg-[color:var(--tt-surface-nested)]" />
      </ScorecardStateCard>
    )
  }

  if (hydration.status === "loading" && hydration.result) {
    return shell(
      <>
        <p className="mb-3 text-xs text-[color:var(--tt-text-muted)]" data-testid="scorecard.page.updating">
          Updating for {hydration.scopeLabel}…
        </p>
        <ScorecardRulesPageView
          result={hydration.result}
          scopeLabel={hydration.scopeLabel}
          scopeFilters={scopeFilters}
          onScopeChange={onScopeChange}
          userId={user!.id}
          filteredTrades={hydration.filteredTrades}
          totalTradesInScope={hydration.totalTradesInScope}
          proFeatureUnlocked={proFeatureUnlocked}
          accounts={accounts}
          copyGroups={copyGroups}
        />
      </>
    )
  }

  if (hydration.status === "error") {
    return shell(
      <ScorecardStateCard testId="scorecard.page.error">
        <p className="text-sm text-[color:var(--tt-negative)]">
          {hydration.errorMessage ?? "Could not load scorecard data."}
        </p>
        <Link href="/dashboard" className="tt-scorecard-v2-link mt-4 inline-block">
          Return to Dashboard
        </Link>
      </ScorecardStateCard>
    )
  }

  if (hydration.status === "empty") {
    return shell(
      <>
        <ScorecardRulesScopeOnly
          scopeFilters={scopeFilters}
          onScopeChange={onScopeChange}
          scopeLabel={hydration.scopeLabel}
          accounts={accounts}
          copyGroups={copyGroups}
        />
        <ScorecardStateCard testId="scorecard.page.empty">
          <p className="text-sm text-[color:var(--tt-text-secondary)]">
            No trades match this scope ({hydration.scopeLabel}). Adjust filters or log trades.
          </p>
        </ScorecardStateCard>
      </>
    )
  }

  if (!hydration.result || !user?.id) {
    return shell(
      <ScorecardStateCard testId="scorecard.page.unavailable">
        <p className="text-sm text-[color:var(--tt-text-secondary)]">
          Open the dashboard to load your journal, then return here.
        </p>
        <Link href="/dashboard" className="tt-scorecard-v2-link mt-4 inline-block">
          Go to Dashboard
        </Link>
      </ScorecardStateCard>
    )
  }

  return shell(
    <>
      {hydration.errorMessage ? (
        <p className="mb-3 text-xs text-[color:var(--tt-warning)]" role="status">
          Some journal data could not be refreshed: {hydration.errorMessage}
        </p>
      ) : null}
      {hydration.usingCachedSnapshot ? (
        <p className="mb-3 text-xs text-[color:var(--tt-text-muted)]" data-testid="scorecard.page.cached">
          Showing saved breakdown — refreshing live data…
        </p>
      ) : null}
      <ScorecardRulesPageView
        result={hydration.result}
        scopeLabel={hydration.scopeLabel}
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        userId={user.id}
        filteredTrades={hydration.filteredTrades}
        totalTradesInScope={hydration.totalTradesInScope}
        proFeatureUnlocked={proFeatureUnlocked}
        accounts={accounts}
        copyGroups={copyGroups}
      />
    </>
  )
}

function ScorecardRulesScopeOnly(props: React.ComponentProps<typeof ScorecardRulesScopeToolbar>) {
  return (
    <div className="mb-4">
      <ScorecardRulesScopeToolbar {...props} />
    </div>
  )
}