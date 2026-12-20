"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/app/components/ui"

export default function CheckoutCanceledPage() {
  const router = useRouter()

  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--tt-surface)] p-8 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--tt-muted)]">
          Checkout canceled
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[var(--tt-text)]">
          No changes made
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--tt-muted)]">
          You stayed on your current plan. TradeTraxs Free is unchanged, and you can upgrade to TraxPro whenever you are ready.
        </p>
        <div className="mt-8 flex flex-col gap-2 sm:flex-row">
          <Button
            type="button"
            variant="accent"
            className="w-full sm:flex-1"
            onClick={() => router.push("/pricing")}
          >
            View TraxPro pricing
          </Button>
          <Button
            type="button"
            variant="secondary"
            className="w-full sm:flex-1"
            onClick={() => router.push("/settings#subscription")}
          >
            Plan &amp; Billing
          </Button>
        </div>
        <p className="mt-6 text-center text-xs text-[var(--tt-muted)]">
          <Link href="/dashboard" className="text-[var(--tt-accent)] hover:underline">
            Return to Dashboard
          </Link>
        </p>
      </div>
    </div>
  )
}