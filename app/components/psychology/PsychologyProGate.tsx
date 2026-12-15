"use client"

import { useEffect, useRef, type ReactNode } from "react"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"

type PsychologyProGateProps = {
  children: ReactNode
  variant?: "legacy" | "v2"
}

/** Mirrors iOS premium psychology + AI route gating. */
export default function PsychologyProGate({
  children,
  variant = "legacy",
}: PsychologyProGateProps) {
  const { profile } = useUserProfile()
  const { proFeatureUnlocked, presentFeature } = useProGate(profile)
  const didPresentRef = useRef(false)

  useEffect(() => {
    if (proFeatureUnlocked) {
      didPresentRef.current = false
      return
    }
    if (didPresentRef.current) return
    didPresentRef.current = true
    presentFeature("premium_analytics")
  }, [presentFeature, proFeatureUnlocked])

  if (!proFeatureUnlocked) {
    return (
      <TraxProFeaturePreviewCard
        title="TraxPro psychology analytics"
        message="Advanced psychology analytics and coaching are included with TraxPro."
        feature="premium_analytics"
        className={variant === "v2" ? "tt-psych-v2-card" : undefined}
        testId="dashboard.psychology.upgrade.traxpro"
      />
    )
  }

  return <>{children}</>
}
