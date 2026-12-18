"use client"

import { useState } from "react"
import { supabaseBearerHeaders } from "@/lib/supabaseBearerFetch"
import type { AffiliateConnectRow } from "@/lib/affiliateStripeConnect"
import {
  affiliateConnectPhase,
  affiliateConnectPhaseLabel,
  isAffiliatePayoutSetupComplete,
} from "@/lib/affiliateStripeConnect"
import { STRIPE_CONNECT_PRIMARY_BUTTON_CLASS } from "@/lib/affiliateUi"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import {
  SETTINGS_V2_BODY,
  SETTINGS_V2_BODY_MUTED,
  SETTINGS_V2_BTN_PRIMARY,
  SETTINGS_V2_CARD,
  SETTINGS_V2_ERROR,
  SETTINGS_V2_PROFILE_INLINE_ACTIONS,
  SETTINGS_V2_PROFILE_SECTION_HEADING,
  SETTINGS_V2_STATUS_POSITIVE,
  SETTINGS_V2_STATUS_WARNING,
} from "@/app/components/settings/settingsV2Chrome"

type Props = {
  /** Affiliate row incl. Stripe Connect fields (null if no row yet). */
  affiliateConnect: AffiliateConnectRow | null
  /** Show this section (e.g. approved affiliate). */
  show: boolean
  presentation?: "legacy" | "settings-v2" | "settings-v2-embedded"
}

export default function AffiliatePayoutSetupCard({
  affiliateConnect,
  show,
  presentation = "legacy",
}: Props) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (!show) return null

  const phase = affiliateConnectPhase(affiliateConnect)
  const phaseLabel = affiliateConnectPhaseLabel(phase)
  const setupComplete = isAffiliatePayoutSetupComplete(affiliateConnect)
  const hasAffiliateRow = Boolean(affiliateConnect?.id)

  async function handleCompleteSetup() {
    setError(null)
    setBusy(true)
    try {
      const res = await fetch("/api/affiliates/connect/account-link", {
        method: "POST",
        credentials: "include",
        headers: {
          ...(await supabaseBearerHeaders()),
        },
      })
      const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string }
      if (!res.ok) {
        setError(
          toUserFacingErrorMessage(
            data.error,
            "Could not start onboarding. Please try again."
          )
        )
        return
      }
      if (data.url) {
        window.location.href = data.url
        return
      }
      setError("Could not start onboarding. Please try again.")
    } finally {
      setBusy(false)
    }
  }

  const embedded = presentation === "settings-v2-embedded"
  const shell = embedded
    ? "tt-settings-v2-affiliate-payout-embed min-w-0"
    : presentation === "settings-v2"
      ? `${SETTINGS_V2_CARD} p-4`
      : "rounded-xl border border-white/10 bg-black/20 p-4"
  const primaryBtn = embedded
    ? SETTINGS_V2_BTN_PRIMARY
    : presentation === "settings-v2"
      ? `${SETTINGS_V2_BTN_PRIMARY} w-full sm:w-auto`
      : STRIPE_CONNECT_PRIMARY_BUTTON_CLASS

  const statusExtra = setupComplete ? (
    <span className={`ml-2 ${SETTINGS_V2_STATUS_POSITIVE}`}>· Payouts enabled</span>
  ) : affiliateConnect?.stripe_payouts_enabled === false &&
      affiliateConnect?.stripe_details_submitted ? (
    <span className={`ml-2 ${SETTINGS_V2_STATUS_WARNING}`}>· Stripe may still be verifying</span>
  ) : null

  if (embedded) {
    return (
      <div className={shell}>
        <h4 className={`${SETTINGS_V2_PROFILE_SECTION_HEADING} mt-3`}>Stripe payout setup</h4>
        <p className={`${SETTINGS_V2_BODY} mt-2 text-sm`}>
          <span className={SETTINGS_V2_BODY_MUTED}>Status: </span>
          <span className="font-semibold">{phaseLabel}</span>
          {statusExtra}
        </p>
        {!hasAffiliateRow ? (
          <p className={`${SETTINGS_V2_BODY_MUTED} mt-2 text-xs`}>
            Complete this after your affiliate record is ready.
          </p>
        ) : setupComplete ? (
          <p className={`${SETTINGS_V2_STATUS_POSITIVE} mt-2 text-sm`}>
            Setup complete. Request payouts when you have a balance.
          </p>
        ) : (
          <>
            <div className={SETTINGS_V2_PROFILE_INLINE_ACTIONS}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleCompleteSetup()}
                className={primaryBtn}
              >
                {busy ? "Opening…" : "Complete payout setup"}
              </button>
            </div>
            {error ? (
              <p className={`${SETTINGS_V2_ERROR} mt-2 text-xs`}>{error}</p>
            ) : null}
          </>
        )}
      </div>
    )
  }

  return (
    <div className={shell}>
      <p className="text-xs font-medium uppercase tracking-wide text-gray-400">Stripe payout setup</p>
      <p className="mt-2 text-sm text-gray-300">
        Status:{" "}
        <span className="font-semibold text-white">{phaseLabel}</span>
        {setupComplete ? (
          <span className="ml-2 text-emerald-400">· Payouts enabled</span>
        ) : affiliateConnect?.stripe_payouts_enabled === false &&
          affiliateConnect?.stripe_details_submitted ? (
          <span className="ml-2 text-amber-300/90">· Stripe may still be verifying</span>
        ) : null}
      </p>

      {!hasAffiliateRow ? (
        <p className="mt-2 text-xs text-gray-400">
          After your application is approved and your affiliate record is ready, you can complete payout setup
          here.
        </p>
      ) : setupComplete ? (
        <p className="mt-2 text-sm text-emerald-400/95">
          Your payout setup is complete. You can request payouts from the Payouts page when you have a
          balance.
        </p>
      ) : (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCompleteSetup()}
            className={primaryBtn}
          >
            {busy ? "Opening…" : "Complete payout setup"}
          </button>
          {error ? (
            <p className={presentation === "settings-v2" ? SETTINGS_V2_ERROR : "text-xs text-red-300"}>
              {error}
            </p>
          ) : (
            <p className="text-xs text-gray-400">
              You&apos;ll finish identity and bank details on Stripe&apos;s secure page.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
