"use client"

import { useEffect, useRef, type ReactNode } from "react"
import PsychologyAnalyticsDetail from "@/app/components/psychology/PsychologyAnalyticsDetail"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import TraxProSampleDataCallout from "@/app/components/monetization/TraxProSampleDataCallout"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { buildPsychologyAnalyticsSamplePresentation } from "@/lib/psychology/psychologyAnalyticsPreviewSupport"
import { computeScopePsychologyTradeMetrics } from "@/lib/psychology/scopePsychologyTradeMetrics"

type Props = {
  children: ReactNode
  variant?: "legacy" | "v2"
}

/**
 * iOS parity: verification when unknown; sample preview when confirmed Free;
 * full analytics when Pro or enforcement off.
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

  if (restrictsPremiumFeatures) {
    const sample = buildPsychologyAnalyticsSamplePresentation()
    return (
      <div className="tt-psych-v2-page-stack" data-testid="psychologyAnalytics.freePreview">
        <TraxProSampleDataCallout subtitle="Sample psychology analytics — upgrade to analyze your real journal data." />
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
        />
        <TraxProFeaturePreviewCard
          title="Unlock your psychology analytics"
          feature="premium_analytics"
          testId="psychologyAnalytics.upgrade"
        />
      </div>
    )
  }

  return <>{children}</>
}