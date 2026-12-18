"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/app/components/ui"
import { useBillingEntitlement } from "@/app/components/monetization/BillingEntitlementProvider"
import EntitlementStatusNotice from "@/app/components/monetization/EntitlementStatusNotice"
import { useUserProfile } from "@/lib/useUserProfile"
import { supabase } from "@/lib/supabaseClient"
import { pickUserProfileFields } from "@/lib/UserProfileProvider"
import {
  clearStripeReconciliationSignals,
  markStripeReconciliationPending,
} from "@/lib/stripeReconciliation"
import { syncMembershipAfterStripeCheckout } from "@/lib/syncMembershipAfterStripeCheckout"
import { loadBillingEntitlement } from "@/lib/billingEntitlementClient"
import { LOADING_COPY } from "@/lib/loadingCopy"

type Phase = "pending" | "confirmed" | "delayed" | "error"

export default function CheckoutSuccessClient() {
  const router = useRouter()
  const { user, refreshProfile } = useUserProfile()
  const billing = useBillingEntitlement()
  const [phase, setPhase] = useState<Phase>("pending")
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    if (!user?.id) return
    const userId = user.id
    markStripeReconciliationPending(userId)
    let cancelled = false

    void (async () => {
      await syncMembershipAfterStripeCheckout(supabase, userId, {
        pickProfile: pickUserProfileFields,
      })
      if (cancelled) return
      await refreshProfile()
      const state = await loadBillingEntitlement(userId, { force: true })
      if (cancelled) return
      await billing.refresh()

      if (state.status === "ready" && state.snapshot?.traxProActive) {
        clearStripeReconciliationSignals()
        setPhase("confirmed")
        return
      }

      if (state.status === "error") {
        setPhase("error")
        setMessage(
          "We could not verify TraxPro yet. Your payment may still be processing."
        )
        return
      }

      setPhase("delayed")
      setMessage(
        "Payment received — TraxPro is still activating. This usually takes under a minute."
      )
    })()

    return () => {
      cancelled = true
    }
  }, [user?.id, refreshProfile, billing])

  useEffect(() => {
    if (phase !== "delayed" || !user?.id) return
    if (billing.status === "ready" && billing.snapshot?.traxProActive) {
      clearStripeReconciliationSignals()
      setPhase("confirmed")
    }
  }, [phase, user?.id, billing.status, billing.snapshot?.traxProActive, user])

  if (!user?.id) {
    return (
      <p className="text-sm text-gray-300">
        <Link href="/login?next=%2Fcheckout%2Fsuccess" className="text-blue-400 underline">
          Sign in
        </Link>{" "}
        to finish activating TraxPro.
      </p>
    )
  }

  if (phase === "pending") {
    return <p className="text-sm text-gray-300">{LOADING_COPY.finishTrial}</p>
  }

  if (phase === "error") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-amber-100">{message}</p>
        <EntitlementStatusNotice
          status={billing.status}
          onRetry={() => void billing.refresh()}
        />
        <Button type="button" variant="secondary" onClick={() => router.push("/settings#subscription")}>
          Open Plan &amp; Billing
        </Button>
      </div>
    )
  }

  if (phase === "delayed") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-gray-200">{message}</p>
        <p className="text-xs text-gray-400">
          You can leave this page — we will unlock TraxPro automatically once billing sync completes.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={() => void billing.refresh()}>
            Check again
          </Button>
          <Button type="button" variant="accent" onClick={() => router.push("/dashboard")}>
            Go to Dashboard
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <p className="text-lg font-semibold text-emerald-200">TraxPro is active</p>
      <p className="text-sm text-gray-300">
        Your membership is confirmed. Premium features are unlocked on web and iOS with the same account.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="accent" onClick={() => router.push("/dashboard")}>
          Go to Dashboard
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.push("/settings#subscription")}>
          Plan &amp; Billing
        </Button>
      </div>
    </div>
  )
}