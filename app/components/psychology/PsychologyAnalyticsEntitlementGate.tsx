"use client"

import { useEffect, type ReactNode } from "react"
import PsychologyAnalyticsDetail from "@/app/components/psychology/PsychologyAnalyticsDetail"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProPreviewBanner from "@/app/components/monetization/TraxProPreviewBanner"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { buildPsychologyAnalyticsSamplePresentation } from "@/lib/psychology/psychologyAnalyticsPreviewSupport"
import { computeScopePsychologyTradeMetrics } from "@/lib/psychology/scopePsychologyTradeMetrics"
import { useTraxsProPreviewActive } from "@/lib/traxsProPreviewSession"
import {
  PsychologyAnalyticsEntitlementProvider,
} from "@/app/components/psychology/psychologyAnalyticsEntitlement"

type Props = {
  children: ReactNode
  variant?: "legacy" | "v2"
}

/**
 * Web psychology analytics entitlement (presentation only — same Pro/Free signals as iOS).
 *
 * iOS currently auto-shows sample History for confirmed Free on entry; web intentionally
 * shows the member's real scoped overview and gates premium blocks until the user starts
 * an explicit TraxsPro dashboard preview session.
 */
export default function PsychologyAnalyticsEntitlementGate({
  children,
  variant = "v2",
}: Props) {
  const { profile } = useUserProfile()
  const {
    restrictsPremiumFeatures,
    showsEntitlementVerification,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)
  const samplePreviewActive =
    useTraxsProPreviewActive("dashboard") && restrictsPremiumFeatures

  useEffect(() => {
    if (showsEntitlementVerification) {
      void refreshEntitlement()
    }
  }, [showsEntitlementVerification, refreshEntitlement])

  if (showsEntitlementVerification) {
    return (
      <EntitlementStatusNotice
        status={entitlementStatus}
        onRetry={() => void refreshEntitlement()}
      />
    )
  }

  if (samplePreviewActive) {
    const sample = buildPsychologyAnalyticsSamplePresentation()
    return (
      <div className="tt-psych-v2-page-stack" data-testid="psychologyAnalytics.samplePreview">
        <TraxProPreviewBanner
          feature="premium_analytics"
          subtitle="Sample psychology analytics — nothing here is saved to your journal."
          testId="psychologyAnalytics.preview.banner"
        />
        <PsychologyAnalyticsDetail
          variant={variant}
          report={sample.report}
          summary={sample.coachSummary}
          journalTrades={sample.journalTrades}
          checkIns={sample.checkIns}
          behavioralPatternCards={[]}
          scopePsychologyMetrics={computeScopePsychologyTradeMetrics(
            sample.journalTrades
          )}
          scopeLabel="Sample journal"
          gatePremiumSections={false}
        />
      </div>
    )
  }

  return (
    <PsychologyAnalyticsEntitlementProvider
      value={{
        premiumLocked: restrictsPremiumFeatures,
        samplePreviewActive: false,
      }}
    >
      {children}
    </PsychologyAnalyticsEntitlementProvider>
  )
}