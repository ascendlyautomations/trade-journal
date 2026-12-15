"use client"

import React from "react"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import { useProGate } from "@/lib/useProGate"
import { useUserProfile } from "@/lib/useUserProfile"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import type { ProFeatureKind } from "@/lib/proGateReason"
import { proGateFeatureTitle } from "@/lib/monetization/traxProPresentationCopy"

type ProGateProps = {
  isPro?: boolean
  feature?: ProFeatureKind
  children: React.ReactNode
}

export default function ProGate({
  isPro: isProProp,
  feature = "generic",
  children,
}: ProGateProps) {
  const { profile } = useUserProfile()
  const {
    verifiedTraxPro,
    showsEntitlementVerification,
    restrictsPremiumFeatures,
    entitlementStatus,
    refreshEntitlement,
  } = useProGate(profile)
  const isPro = isProProp === true || verifiedTraxPro

  if (showsEntitlementVerification && isProProp !== true) {
    return (
      <EntitlementStatusNotice
        status={entitlementStatus}
        onRetry={() => void refreshEntitlement()}
      />
    )
  }

  if (isPro) {
    return <>{children}</>
  }

  if (!restrictsPremiumFeatures) {
    return <>{children}</>
  }

  return (
    <TraxProFeaturePreviewCard
      title={proGateFeatureTitle(feature)}
      feature={feature}
      testId={`proGate.${feature}`}
    />
  )
}