"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { AlertCircle, Loader2, LogIn } from "lucide-react"
type Props = {
  testId: string
  variant: "loading" | "error" | "sign_in" | "unavailable"
  message?: string
}

export default function ScorecardPageStatePanel({
  testId,
  variant,
  message,
}: Props) {
  const { icon, title, body, action } = resolveCopy(variant, message)

  return (
    <section className="tt-scorecard-v2-card" data-testid={testId}>
      <div className="tt-scorecard-v2-inline-empty">
        <div className="tt-scorecard-v2-inline-empty-icon" aria-hidden>
          {icon}
        </div>
        <div className="min-w-0 flex-1 text-left">
          <p className="text-sm font-semibold text-[color:var(--tt-text)]">{title}</p>
          {body ? (
            <p className="mt-1 text-sm leading-snug text-[color:var(--tt-text-secondary)]">
              {body}
            </p>
          ) : null}
          {action ? <div className="mt-3">{action}</div> : null}
        </div>
      </div>
    </section>
  )
}

function resolveCopy(
  variant: Props["variant"],
  message?: string
): {
  icon: ReactNode
  title: string
  body?: string
  action?: ReactNode
} {
  switch (variant) {
    case "loading":
      return {
        icon: <Loader2 className="h-5 w-5 animate-spin" strokeWidth={1.75} />,
        title: "Loading scorecard",
        body: message ?? "Fetching trades and check-ins for your evaluation scope…",
      }
    case "error":
      return {
        icon: (
          <AlertCircle className="h-5 w-5 text-[color:var(--tt-negative)]" strokeWidth={1.75} />
        ),
        title: "Could not load scorecard",
        body: message ?? "Something went wrong while loading your journal data.",
        action: (
          <Link href="/dashboard" className="tt-scorecard-v2-link">
            Return to Dashboard
          </Link>
        ),
      }
    case "sign_in":
      return {
        icon: <LogIn className="h-5 w-5" strokeWidth={1.75} />,
        title: "Sign in required",
        body: "Sign in to view your trading scorecard, compliance results, and configured rules.",
        action: (
          <Link href="/login" className="tt-v2-btn-primary text-sm">
            Sign in
          </Link>
        ),
      }
    case "unavailable":
      return {
        icon: <AlertCircle className="h-5 w-5" strokeWidth={1.75} />,
        title: "Journal not ready",
        body: message ?? "Open the dashboard to load your journal, then return here.",
        action: (
          <Link href="/dashboard" className="tt-v2-btn-primary text-sm">
            Go to Dashboard
          </Link>
        ),
      }
    default:
      return { icon: null, title: "" }
  }
}