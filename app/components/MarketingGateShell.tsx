"use client"

import { useEffect, type ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import {
  isMarketingRoute,
  isPublicLegalRoute,
} from "@/lib/authRoutes"
import {
  isAuthenticatedAppUser,
} from "@/lib/marketingAccess"
import { profileNeedsOnboarding } from "@/lib/profileOnboardingGate"
import {
  isSubscriptionGateSuspended,
  resolvePostAuthAppPath,
} from "@/lib/subscriptionAccess"
import { isSignupFlowActive, resolveSignupProfileSetupPath } from "@/lib/signupFlow"
import { useUserProfile } from "@/lib/useUserProfile"

function mayBrowseMarketingWhileFinishingSignup(pathname: string | null): boolean {
  if (!pathname) return false
  return isMarketingRoute(pathname) || isPublicLegalRoute(pathname)
}

/**
 * Keeps authenticated signup-flow users off marketing pages (/ , /faq, /pricing),
 * except when they intentionally browse the public homepage or legal pages.
 * Does not redirect members who still owe checkout — they may view the marketing site.
 */
export default function MarketingGateShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, profile, loading, membershipReconciling } = useUserProfile()

  const gateSuspended = isSubscriptionGateSuspended(user?.id, {
    membershipReconciling,
  })
  const onMarketingRoute = isMarketingRoute(pathname)
  const browsingMarketingFreely =
    mayBrowseMarketingWhileFinishingSignup(pathname) && isSignupFlowActive()
  const needsOnboarding = !!profile && profileNeedsOnboarding(profile)
  const signupBlocksMarketing =
    !!user &&
    isAuthenticatedAppUser(user) &&
    isSignupFlowActive() &&
    !browsingMarketingFreely

  const inEntryFlow =
    onMarketingRoute &&
    !gateSuspended &&
    !!user &&
    !loading &&
    (needsOnboarding || signupBlocksMarketing)

  useEffect(() => {
    if (!onMarketingRoute || loading || !user) return
    if (gateSuspended) return
    if (!profile) return

    if (needsOnboarding) {
      router.replace(resolveSignupProfileSetupPath())
      return
    }

    if (signupBlocksMarketing) {
      router.replace(resolvePostAuthAppPath(profile))
    }
  }, [
    onMarketingRoute,
    loading,
    user,
    profile,
    router,
    gateSuspended,
    needsOnboarding,
    signupBlocksMarketing,
  ])

  if (inEntryFlow) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0b1f3a] text-gray-300">
        Setting up your account…
      </div>
    )
  }

  return <>{children}</>
}