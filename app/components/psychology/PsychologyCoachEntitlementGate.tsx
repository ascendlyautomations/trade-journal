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
      <div data-testid="psychologyCoach.upgrade">
        <TraxProFeaturePreviewCard
          variant="page"
          title="Psychology Coach"
          message="Get AI coaching grounded in your trades, check-ins, and patterns—so you can spot tilt earlier and stick to your process."
          feature="premium_analytics"
          showPreview={false}
          testId="psychologyCoach.upgrade.card"
        />
      </div>
    )
  }

  return <>{children}</>
}