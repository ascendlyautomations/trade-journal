"use client"

import { useEffect, useRef, type ReactNode } from "react"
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
    presentFeature,
  } = useProGate(profile)
  const didPresentRef = useRef(false)

  useEffect(() => {
    if (showsEntitlementVerification) {
      void refreshEntitlement()
    }
  }, [showsEntitlementVerification, refreshEntitlement])

  useEffect(() => {
    if (!restrictsPremiumFeatures) {
      didPresentRef.current = false
      return
    }
    if (didPresentRef.current) return
    didPresentRef.current = true
    presentFeature("premium_analytics")
  }, [presentFeature, restrictsPremiumFeatures])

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
      <div className="tt-psych-coach-v2-stack" data-testid="psychologyCoach.upgrade">
        <TraxProFeaturePreviewCard
          title="TraxPro psychology coach"
          message="AI coaching from your journal facts is included with TraxPro."
          feature="premium_analytics"
          testId="dashboard.psychology.upgrade.traxpro"
        />
      </div>
    )
  }

  return <>{children}</>
}