"use client"

import CheckoutSuccessClient from "@/app/components/monetization/CheckoutSuccessClient"

export default function CheckoutSuccessPage() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-white/10 bg-[var(--tt-surface)] p-8 shadow-xl">
        <p className="text-xs font-semibold uppercase tracking-wide text-[var(--tt-muted)]">
          Checkout complete
        </p>
        <h1 className="mt-2 text-2xl font-bold text-[var(--tt-text)]">
          Thank you
        </h1>
        <div className="mt-6">
          <CheckoutSuccessClient />
        </div>
      </div>
    </div>
  )
}