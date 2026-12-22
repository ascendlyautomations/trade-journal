"use client"

import { useEffect, type ReactNode } from "react"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"

type Props = {
  children: ReactNode
}

/** iOS parity: coach is fully gated for confirmed Free (`AICoachLockedGateSheet`). */
export default function PsychologyCoachEntitlementGate({ children }: Props) {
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
    return (
      <div
        className="tt-psych-coach-v2-stack mx-auto w-full max-w-lg py-4"
        data-testid="psychologyCoach.upgrade"
      >
        <TraxProFeaturePreviewCard
          variant="page"
          showBackLink
          title="Psychology Coach"
          message="AI coaching from your journal facts is included with TraxPro."
          feature="premium_analytics"
          testId="psychologyCoach.upgrade.card"
        />
      </div>
    )
  }

  return <>{children}</>
}