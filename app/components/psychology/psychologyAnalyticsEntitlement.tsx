"use client"

import { createContext, useContext, type ReactNode } from "react"

export type PsychologyAnalyticsEntitlementState = {
  /** Confirmed Free tier — premium comparison/insight/coach sections use TraxPro gates. */
  premiumLocked: boolean
  /** Active TraxsPro `dashboard` preview session — show isolated sample analytics. */
  samplePreviewActive: boolean
}

const PsychologyAnalyticsEntitlementContext =
  createContext<PsychologyAnalyticsEntitlementState>({
    premiumLocked: false,
    samplePreviewActive: false,
  })

export function PsychologyAnalyticsEntitlementProvider({
  value,
  children,
}: {
  value: PsychologyAnalyticsEntitlementState
  children: ReactNode
}) {
  return (
    <PsychologyAnalyticsEntitlementContext.Provider value={value}>
      {children}
    </PsychologyAnalyticsEntitlementContext.Provider>
  )
}

export function usePsychologyAnalyticsEntitlement(): PsychologyAnalyticsEntitlementState {
  return useContext(PsychologyAnalyticsEntitlementContext)
}