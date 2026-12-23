"use client"

import { useEffect, useState } from "react"
import { AFFILIATE_PRIMARY_BUTTON_CLASS } from "@/lib/affiliateUi"
import ModalCloseButton from "@/app/components/ui/ModalCloseButton"
import { useModalScrollLock } from "@/app/components/ui/modalLayout"

type Props = {
  open: boolean
  onClose: () => void
  /** Max that can be requested this cycle (RPC `availableToRequest`). */
  availableAmount: number
  /** Minimum request amount in USD (e.g. 100). */
  minimumAmount: number
  onSubmit: (amount: number) => Promise<{ error: string | null }>
}

function roundMoney(n: number): number {
  return Math.round(n * 100) / 100
}

export default function AffiliatePayoutRequestModal({
  open,
  onClose,
  availableAmount,
  minimumAmount,
  onSubmit,
}: Props) {
  const [amountInput, setAmountInput] = useState("")
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reset modal when closed
      setAmountInput("")
      setFormError(null)
      setBusy(false)
    }
  }, [open])

  useModalScrollLock(open)

  useEffect(() => {
    if (!open || busy) return
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [open, busy, onClose])

  if (!open) return null

  const max = roundMoney(Math.max(0, availableAmount))
  const min = roundMoney(Math.max(0, minimumAmount))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)
    const raw = amountInput.trim()
    const n = parseFloat(raw)
    if (raw === "" || Number.isNaN(n) || n <= 0) {
      setFormError("Enter an amount greater than zero.")
      return
    }
    const rounded = roundMoney(n)
    if (min > 0 && rounded < min - 0.001) {
      setFormError(`Minimum request is $${min.toFixed(2)}.`)
      return
    }
    if (rounded > max + 0.001) {
      setFormError(`Amount cannot exceed available to request (${max.toFixed(2)}).`)
      return
    }

    setBusy(true)
    const { error } = await onSubmit(rounded)
    setBusy(false)
    if (error) {
      setFormError(error)
      return
    }
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-[10050] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!busy) onClose()
      }}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-white/10 bg-[#152238] p-6 text-white shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-labelledby="payout-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="payout-modal-title" className="text-lg font-semibold text-emerald-300">
            Request payout
          </h2>
          <ModalCloseButton onClick={onClose} disabled={busy} />
        </div>

        <p className="mt-2 text-sm text-gray-400">
          Available to request:{" "}
          <span className="font-semibold tabular-nums text-emerald-300">${max.toFixed(2)}</span>
          {min > 0 ? (
            <>
              {" "}
              · Minimum request:{" "}
              <span className="font-semibold tabular-nums text-amber-200">${min.toFixed(2)}</span>
            </>
          ) : null}
        </p>

        <form className="mt-5 space-y-4" onSubmit={(e) => void handleSubmit(e)}>
          {formError ? (
            <p className="rounded-lg border border-red-400/40 bg-red-500/15 px-3 py-2 text-xs text-red-100">
              {formError}
            </p>
          ) : null}

          <label className="block">
            <span className="text-xs text-gray-400">Amount (USD)</span>
            <div className="relative mt-1">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                disabled={busy}
                className="tt-pres-overlay-field w-full rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-strong)] bg-[color:var(--tt-surface-nested)] py-2 pl-7 pr-3 font-mono text-sm text-[color:var(--tt-text)] placeholder:text-[color:var(--tt-text-muted)] focus:border-[color:var(--tt-accent)] focus:outline-none focus:ring-2 focus:ring-[color:var(--tt-ring)] disabled:opacity-50"
                placeholder={max >= min && min > 0 ? `${min.toFixed(2)} – ${max.toFixed(2)}` : "0.00"}
              />
            </div>
          </label>

          <button
            type="submit"
            disabled={busy || max <= 0 || (min > 0 && max < min - 0.001)}
            className={`w-full ${AFFILIATE_PRIMARY_BUTTON_CLASS} py-2.5`}
          >
            {busy ? "Submitting…" : "Submit request"}
          </button>
        </form>

        <p className="mt-4 text-xs text-gray-400">
          Requests are reviewed by the team. Amount must be between the minimum and your available balance.
        </p>
      </div>
    </div>
  )
}
