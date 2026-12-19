"use client"

import "../utilityDesktopTheme.css"
import { Suspense, useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { supabase } from "@/lib/supabaseClient"
import { CSV_SUPPORT_BROKERS } from "@/lib/csvBrokerHint"
import { submitCsvSupportRequest } from "@/lib/submitCsvSupportRequest"
import { useUserProfile } from "@/lib/useUserProfile"
import {
  submissionFileBrowse,
  submissionFilePicker,
  submissionFormCard,
  submissionInput,
  submissionLabel,
  submissionPageShell,
  submissionSubmitButton,
  submissionSubtitle,
  submissionTextarea,
  submissionTitle,
} from "@/lib/submissionFormStyles"
import {
  AUTH_UTILITY_POSITIVE_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"

const SUCCESS_MESSAGE =
  "Thank you for helping improve TradeTraxs. Your CSV sample has been submitted and may be used to support additional brokers/platforms in future updates."

function brokerFromQuery(raw: string | null): string {
  if (!raw?.trim()) return ""
  const match = CSV_SUPPORT_BROKERS.find(
    (b) => b.toLowerCase() === raw.trim().toLowerCase()
  )
  return match ?? raw.trim()
}

function CsvSupportForm() {
  const router = useRouter()
  const { user } = useUserProfile()
  const searchParams = useSearchParams()
  const [brokerName, setBrokerName] = useState("")
  const [notes, setNotes] = useState("")
  const [csvFile, setCsvFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    const prefill = brokerFromQuery(searchParams.get("broker"))
    if (prefill) setBrokerName(prefill)
  }, [searchParams])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError("")

    const broker = brokerName.trim()
    if (!broker) {
      setError("Please enter your broker or platform name.")
      return
    }
    if (!csvFile) {
      setError("Please attach a CSV file.")
      return
    }

    setLoading(true)

    if (!user?.id) {
      setLoading(false)
      router.push("/login")
      return
    }

    const result = await submitCsvSupportRequest(supabase, {
      csvFile,
      brokerName: broker,
      notes: notes.trim() || null,
      userId: user.id,
    })

    if (!result.ok) {
      setError(result.message)
      setLoading(false)
      return
    }

    setBrokerName("")
    setNotes("")
    setCsvFile(null)
    setSuccess(true)
    setLoading(false)
  }

  if (success) {
    return (
      <div className={`${submissionFormCard} p-6 md:p-8`}>
        <h1 className={submissionTitle}>CSV sample received</h1>
        <p
          className={`mt-6 text-center text-sm leading-relaxed ${AUTH_UTILITY_POSITIVE_CLASS}`}
        >
          {SUCCESS_MESSAGE}
        </p>
        <button
          type="button"
          onClick={() => router.push("/app")}
          className={`mt-8 w-full ${submissionSubmitButton}`}
        >
          Back to Add Trade
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={submissionFormCard}
    >
      <h1 className={submissionTitle}>CSV import support</h1>
      <p className={submissionSubtitle}>
        Share a sample export so we can add support for your broker or platform.
      </p>

      <label className={submissionLabel}>Broker / platform name</label>
      <input
        type="text"
        list="csv-support-brokers"
        value={brokerName}
        onChange={(e) => setBrokerName(e.target.value)}
        placeholder="e.g. Tradovate, NinjaTrader, TopStep"
        className={submissionInput}
        required
      />
      <datalist id="csv-support-brokers">
        {CSV_SUPPORT_BROKERS.map((b) => (
          <option key={b} value={b} />
        ))}
      </datalist>

      <label className={submissionLabel}>Notes (optional)</label>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Account type, export steps, or anything that helps."
        rows={4}
        className={submissionTextarea}
      />

      <label className={submissionLabel}>CSV file</label>
      <label className={submissionFilePicker}>
        <span className="truncate">{csvFile ? csvFile.name : "Choose a .csv file..."}</span>
        <span className={submissionFileBrowse}>
          Browse
        </span>
        <input
          type="file"
          accept=".csv,text/csv"
          required
          onChange={(e) => setCsvFile(e.target.files?.[0] ?? null)}
          className="hidden"
        />
      </label>

      {error ? <p className="mb-3 text-sm text-red-300">{error}</p> : null}

      <button
        type="submit"
        disabled={loading || !brokerName.trim() || !csvFile}
        className={`${submissionSubmitButton} hover:scale-[1.01] disabled:hover:scale-100`}
      >
        {loading ? "Submitting..." : "Submit CSV sample"}
      </button>
    </form>
  )
}

export default function CsvSupportPage() {
  return (
    <>
      <div
        {...authUtilityPresentationRootProps}
        className={`tt-phase4-dark ${submissionPageShell}`}
      >
        <div className="mx-auto w-full max-w-2xl">
          <Suspense
            fallback={
              <div
                className={`${submissionFormCard} text-center text-sm text-[color:var(--tt-text-muted)]`}
              >
                Loading…
              </div>
            }
          >
            <CsvSupportForm />
          </Suspense>
        </div>
      </div>
    </>
  )
}
