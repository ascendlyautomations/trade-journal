"use client"

import "../../../utilityDesktopTheme.css"
import Link from "next/link"
import { submissionPageShell } from "@/lib/submissionFormStyles"
import {
  AUTH_UTILITY_EMPHASIS_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  AUTH_UTILITY_PRIMARY_BUTTON_CLASS,
  AUTH_UTILITY_GHOST_BUTTON_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"

export default function AffiliatePayoutSetupRefreshPage() {
  return (
    <div
      {...authUtilityPresentationRootProps}
      className={`${submissionPageShell} max-lg:px-3`}
    >
      <div className="mx-auto max-w-lg py-10 text-center max-lg:py-8">
        <div className="rounded-xl border border-[color:color-mix(in_srgb,var(--tt-warning)_40%,var(--tt-border))] bg-[color:color-mix(in_srgb,var(--tt-warning)_12%,var(--tt-surface-nested))] px-6 py-8">
          <h1 className={`text-lg font-semibold ${AUTH_UTILITY_EMPHASIS_CLASS}`}>
            Onboarding link expired
          </h1>
          <p className={`mt-2 text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
            Stripe could not resume the previous session. Go back and tap{" "}
            <strong className={AUTH_UTILITY_EMPHASIS_CLASS}>Complete payout setup</strong> again, from your
            affiliate dashboard, settings (Affiliate tab), or payouts page.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:justify-center">
            <Link href="/payouts" className={AUTH_UTILITY_PRIMARY_BUTTON_CLASS}>
              Payouts
            </Link>
            <Link
              href="/affiliate/dashboard"
              className={AUTH_UTILITY_GHOST_BUTTON_CLASS}
            >
              Affiliate dashboard
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}