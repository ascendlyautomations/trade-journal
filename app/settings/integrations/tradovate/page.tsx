"use client"

import "../../../utilityDesktopTheme.css"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { Suspense, useEffect, useMemo } from "react"
import {
  tradovateCallbackUserMessage,
  type TradovateCallbackOutcome,
} from "@/lib/integrations/tradovate/tradovateOAuthCallback"

const BROKER_INTEGRATIONS_HREF = "/settings#broker-integrations"

function TradovateIntegrationResultInner() {
  const searchParams = useSearchParams()
  const router = useRouter()

  const outcome = useMemo((): TradovateCallbackOutcome | null => {
    const status = searchParams.get("status")
    if (status === "success") return { kind: "success" }
    if (status === "error") {
      const reason = searchParams.get("reason")
      const allowed = [
        "denied",
        "invalid_state",
        "missing_code",
        "state_expired",
        "token_exchange",
        "identity_mismatch",
        "server",
      ] as const
      const normalized = allowed.includes(reason as (typeof allowed)[number])
        ? (reason as Extract<TradovateCallbackOutcome, { kind: "error" }>["reason"])
        : "server"
      return { kind: "error", reason: normalized }
    }
    return null
  }, [searchParams])

  const message = useMemo(() => {
    if (outcome) return tradovateCallbackUserMessage(outcome)
    return "Connect Tradovate from Broker Integrations in Settings."
  }, [outcome])

  const isSuccess = outcome?.kind === "success"

  useEffect(() => {
    if (!isSuccess) return
    router.replace(BROKER_INTEGRATIONS_HREF)
  }, [isSuccess, router])

  if (isSuccess) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center px-6 py-16 text-center">
        <p className="text-sm text-[color:var(--tt-text-muted,#94a3b8)]">
          Tradovate connected. Opening Broker Integrations…
        </p>
      </div>
    )
  }

  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center px-6 py-16 text-center">
      <h1 className="mb-3 text-xl font-semibold tracking-tight text-[color:var(--tt-text,#f8fafc)]">
        Connection issue
      </h1>
      <p className="max-w-md text-sm leading-relaxed text-[color:var(--tt-text-muted,#94a3b8)]">
        {message}
      </p>
      <Link
        href={BROKER_INTEGRATIONS_HREF}
        className="tt-settings-v2-btn-primary mt-8 inline-flex px-4 py-2 text-sm font-semibold"
      >
        Back to Broker Integrations
      </Link>
    </div>
  )
}

export default function TradovateIntegrationResultPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[40vh] items-center justify-center text-sm text-[color:var(--tt-text-muted,#94a3b8)]">
          Loading…
        </div>
      }
    >
      <TradovateIntegrationResultInner />
    </Suspense>
  )
}