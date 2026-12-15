"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import { useCallback, useMemo, useState } from "react"
import "@/app/components/scorecard/scorecardV2Canvas.css"
import "../trades/tradesV2Canvas.css"
import ScorecardRulesPageView from "@/app/components/scorecard/ScorecardRulesPageView"
import ScorecardPageStatePanel from "@/app/components/scorecard/ScorecardPageStatePanel"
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
import { useTraxsProPreviewActive } from "@/lib/traxsProPreviewSession"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { usePhoneWebTouchTarget } from "@/lib/usePhoneWebTouchTarget"
import { useCachedAccounts } from "@/lib/useAppDataCache"
import { shouldFetchCopyTradingGroupsForFilter } from "@/lib/tradeAccountSelection"
import { useCopyTradingGroups } from "@/lib/useCopyTradingGroups"
import type { DashboardAccountRow } from "@/app/components/dashboard/dashboardTypes"

export default function ScorecardRulesPage() {
  useScrollPageTopOnMount()
  const router = useRouter()
  const phoneWeb = usePhoneWebTouchTarget()
  const { user, profile } = useUserProfile()
  const {
    restrictsTradingRulesComplianceAnalytics,
    showsEntitlementVerification,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)
  const tradingRulesPreviewActive = useTraxsProPreviewActive("tradingRules")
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

  if (showsEntitlementVerification) {
    return shell(
      <EntitlementStatusNotice
        status={entitlementStatus}
        onRetry={() => void refreshEntitlement()}
        className="mx-auto max-w-lg py-8"
      />
    )
  }

  const rulesEntitlementProps = {
    restrictsTradingRulesAnalytics: restrictsTradingRulesComplianceAnalytics,
    tradingRulesPreviewActive,
  }

  if (hydration.status === "loading" && !hydration.result) {
    return shell(
      <ScorecardPageStatePanel testId="scorecard.page.loading" variant="loading" />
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
          journalTradeCount={hydration.journalTradeCount}
          accounts={accounts}
          copyGroups={copyGroups}
          {...rulesEntitlementProps}
        />
      </>
    )
  }

  if (hydration.status === "error") {
    return shell(
      <ScorecardPageStatePanel
        testId="scorecard.page.error"
        variant="error"
        message={hydration.errorMessage ?? undefined}
      />
    )
  }

  if (hydration.status === "empty") {
    if (!user?.id) {
      return shell(
        <ScorecardPageStatePanel testId="scorecard.page.empty" variant="sign_in" />
      )
    }
    return shell(
      <ScorecardRulesPageView
        result={null}
        scopeLabel={hydration.scopeLabel}
        scopeFilters={scopeFilters}
        onScopeChange={onScopeChange}
        userId={user.id}
        filteredTrades={hydration.filteredTrades}
        totalTradesInScope={hydration.totalTradesInScope}
        journalTradeCount={hydration.journalTradeCount}
        accounts={accounts}
        copyGroups={copyGroups}
        {...rulesEntitlementProps}
      />
    )
  }

  if (!hydration.result || !user?.id) {
    return shell(
      <ScorecardPageStatePanel testId="scorecard.page.unavailable" variant="unavailable" />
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
        journalTradeCount={hydration.journalTradeCount}
        accounts={accounts}
        copyGroups={copyGroups}
        {...rulesEntitlementProps}
      />
    </>
  )
}
