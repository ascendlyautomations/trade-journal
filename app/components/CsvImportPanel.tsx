"use client"

import { useRef, useState } from "react"
import Papa from "papaparse"
import { supabase } from "@/lib/supabaseClient"
import {
  type CsvRow,
  buildTradesFromParsedCsv,
  isTradovateCsvRow,
  mapCsvHeadersToFields,
  stripBom,
  tradesInsertRowsPrivate,
} from "@/lib/csvTradeParsers"
import { ensureImportedCsvAccountRegistered } from "@/lib/ensureManualUserAccount"
import {
  type CsvSelectedAccount,
  insertCsvTradesWithAccount,
} from "@/lib/insertCsvTradesWithAccount"
import { filterExistingCsvImportRows } from "@/lib/filterExistingCsvImportRows"
import { feedbackPresets, persistentSuccess } from "@/lib/feedbackPresets"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { buildCsvSupportNotes } from "@/lib/csvImportSupportNotes"
import { supabaseMutationFeedback } from "@/lib/supabaseMutationFeedback"
import { FeedbackModal, useFeedbackPopup } from "@/app/components/ui"
import CsvImportUnsupportedBanner from "@/app/components/CsvImportUnsupportedBanner"
import CsvImportFailureModal from "@/app/components/CsvImportFailureModal"
import {
  detectCsvBrokerHint,
  isCsvFormatUnrecognized,
} from "@/lib/csvBrokerHint"
import {
  buildCsvImportDiagnostics,
  type CsvImportDiagnostics,
} from "@/lib/csvImportDiagnostics"
import CsvImportDiagnosticsPanel from "@/app/components/CsvImportDiagnosticsPanel"
import { consumeAppRateLimit } from "@/lib/consumeAppRateLimit"
import { validateCsvUpload } from "@/lib/uploadValidation"
import { submitCsvSupportRequest } from "@/lib/submitCsvSupportRequest"
import { mirrorAccountSettingsHasUsedInitialImport } from "@/lib/profileSplitMirrorWrites"
import { csvTradesHaveFutureDate } from "@/lib/tradeDateValidation"
import {
  buildQuickInputPatchFromCsvTrade,
  shouldRouteCsvImportToQuickInput,
} from "@/lib/csvSingleTradeQuickInput"
import type { QuickTradeCsvFormPatch } from "@/lib/parseQuickCsvPaste"
import { notifyGettingStartedChecklistMaybeCompleted } from "@/lib/gettingStartedProgressSync"
import { useUserProfile } from "@/lib/useUserProfile"
import { useProGate } from "@/lib/useProGate"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { markProfileCsvImportUsed } from "@/lib/csvImportGate"
import { reconcileBrokerImportMutation } from "@/lib/integrations/brokerImportReconciliation"

export type CsvImportPanelProps = {
  /** Smaller preview + less chrome (e.g. onboarding modal) */
  compact?: boolean
  /** Called after trades are inserted successfully */
  onImportSuccess?: (info: {
    count: number
    skipped: number
    errorSummary?: string
  }) => void
  /**
   * When true, parent handles success feedback (e.g. onboarding modal that closes on complete).
   * Errors still show via this panel's FeedbackModal.
   */
  delegateSuccessFeedback?: boolean
  /** Optional id so an external `<label htmlFor>` can trigger the file input */
  fileInputId?: string
  /**
   * When set, merged into each row before insert (same as `InputTradeForm` CSV import).
   * Use with `requireSelectedAccount` in onboarding.
   */
  selectedAccount?: CsvSelectedAccount | null
  /** If true, import is blocked until `selectedAccount` is set */
  requireSelectedAccount?: boolean
  /** Label stored in csv_support_requests notes when user submits a failed file */
  importSource?: string
  /** When a CSV contains exactly one valid trade, route to Quick Trade instead of bulk import. */
  onSingleTradeDetected?: (patch: QuickTradeCsvFormPatch) => void
  /** Hide long format help (parent shows platform guidance). */
  suppressInlineFormatHelp?: boolean
  /** Hide first-row JSON debug preview. */
  hideRawJsonPreview?: boolean
  /** Compact drag-and-drop target around file input. */
  enableDragDrop?: boolean
  /** Optional class on primary import button. */
  importButtonClassName?: string
}

export default function CsvImportPanel({
  compact = false,
  onImportSuccess,
  delegateSuccessFeedback = false,
  fileInputId,
  selectedAccount = null,
  requireSelectedAccount = false,
  importSource = "csv_import_panel",
  onSingleTradeDetected,
  suppressInlineFormatHelp = false,
  hideRawJsonPreview = false,
  enableDragDrop = false,
  importButtonClassName,
}: CsvImportPanelProps) {
  const { showPopup, feedbackModalProps } = useFeedbackPopup()
  const { user, profile } = useUserProfile()
  const { fromError } = useProGate(profile)
  const { runUpload } = useUploadProgress()
  const [parsed, setParsed] = useState<CsvRow[]>([])
  const [loading, setLoading] = useState(false)
  const [unrecognized, setUnrecognized] = useState(false)
  const [brokerHint, setBrokerHint] = useState<string | null>(null)
  const [diagnostics, setDiagnostics] = useState<CsvImportDiagnostics | null>(null)
  const [csvSupportFile, setCsvSupportFile] = useState<File | null>(null)
  const [failureModalOpen, setFailureModalOpen] = useState(false)
  const [failureReason, setFailureReason] = useState("")
  const [submittingSupport, setSubmittingSupport] = useState(false)
  const importingRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastCsvFileRef = useRef<File | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null)

  function endImport() {
    importingRef.current = false
    setLoading(false)
  }

  async function ensureCsvImportAllowed(): Promise<boolean> {
    if (!user?.id) {
      showPopup(feedbackPresets.importFailed("Please log in first."))
      return false
    }
    return true
  }

  function resetFileInput() {
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  function clearCsvState() {
    setParsed([])
    setUnrecognized(false)
    setBrokerHint(null)
    setDiagnostics(null)
    setCsvSupportFile(null)
    lastCsvFileRef.current = null
    setSelectedFileName(null)
    resetFileInput()
  }

  function openFailureModal(reason: string) {
    setFailureReason(reason)
    setFailureModalOpen(true)
  }

  function applyParsePreview(rows: CsvRow[]) {
    const hint = detectCsvBrokerHint(rows)
    setBrokerHint(hint)
    const preview = buildTradesFromParsedCsv(
      rows,
      "00000000-0000-0000-0000-000000000000"
    )
    const diag = buildCsvImportDiagnostics(rows, preview)
    setUnrecognized(isCsvFormatUnrecognized(preview.summary))
    setDiagnostics(diag)
    return { preview, hint, diag }
  }

  function showParseFailure(
    reason: string,
    rows: CsvRow[] = [],
    preview?: ReturnType<typeof buildTradesFromParsedCsv>
  ) {
    if (rows.length > 0 && preview) {
      setParsed(rows)
      setBrokerHint(detectCsvBrokerHint(rows))
      setUnrecognized(isCsvFormatUnrecognized(preview.summary))
      setDiagnostics(buildCsvImportDiagnostics(rows, preview))
    } else {
      setParsed([])
      setUnrecognized(false)
      setBrokerHint(null)
      setDiagnostics(null)
    }
    openFailureModal(reason)
  }

  async function handleFile(file: File) {
    if (!(await ensureCsvImportAllowed())) {
      return
    }

    lastCsvFileRef.current = file
    setSelectedFileName(file.name)
    setCsvSupportFile(file)
    setFailureModalOpen(false)

    const csvValidationError = validateCsvUpload(file)
    if (csvValidationError) {
      clearCsvState()
      lastCsvFileRef.current = file
      openFailureModal(csvValidationError)
      return
    }

    if (file.size === 0) {
      clearCsvState()
      lastCsvFileRef.current = file
      openFailureModal("The file is empty.")
      return
    }

    let text: string
    try {
      text = await file.text()
    } catch {
      clearCsvState()
      lastCsvFileRef.current = file
      openFailureModal("Could not read the file.")
      return
    }

    if (text.trim() === "undefined") {
      clearCsvState()
      lastCsvFileRef.current = file
      openFailureModal('File content is invalid ("undefined").')
      return
    }

    Papa.parse<CsvRow>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h: string) => stripBom(String(h).trim()),
      error: (err) => {
        clearCsvState()
        lastCsvFileRef.current = file
        openFailureModal(
          handleSupabaseError(err, "Could not parse CSV file.")
        )
      },
      complete: (results) => {
        const fields = (results.meta.fields ?? []).map((f) => stripBom(String(f).trim()))
        const hasHeaders = fields.some((f) => f.length > 0)

        const data = (results.data || []) as CsvRow[]
        const filtered = data.filter(
          (r) => r && typeof r === "object" && Object.keys(r).length > 0
        )

        if (!hasHeaders) {
          showParseFailure("No column headers found in CSV.", filtered)
          lastCsvFileRef.current = file
          return
        }

        if (filtered.length === 0) {
          showParseFailure("No data rows found in CSV.")
          lastCsvFileRef.current = file
          return
        }

        setParsed(filtered)
        const { preview } = applyParsePreview(filtered)

        if (isCsvFormatUnrecognized(preview.summary)) {
          openFailureModal("Unsupported CSV format. No rows could be imported.")
          return
        }

        if (
          shouldRouteCsvImportToQuickInput(preview.parsedTrades) &&
          onSingleTradeDetected
        ) {
          if (csvTradesHaveFutureDate(preview.parsedTrades)) {
            showPopup(feedbackPresets.csvImportFutureTradeDate())
            clearCsvState()
            return
          }

          const patch = buildQuickInputPatchFromCsvTrade(preview.parsedTrades[0])
          clearCsvState()
          showPopup(
            feedbackPresets.singleTradeCsvDetected(() => {
              onSingleTradeDetected(patch)
            })
          )
          return
        }
      },
    })
  }

  async function handleSubmitCsvSupport() {
    const file = lastCsvFileRef.current
    if (!file) {
      showPopup(feedbackPresets.importFailed("No CSV file available to submit."))
      return
    }

    setSubmittingSupport(true)

    if (!user?.id) {
      showPopup(feedbackPresets.importFailed("Please log in first."))
      setSubmittingSupport(false)
      return
    }

    const notes = buildCsvSupportNotes({
      failureReason,
      diagnostics,
      source: importSource,
      originalFilename: file.name,
    })

    const result = await submitCsvSupportRequest(supabase, {
      csvFile: file,
      brokerName: brokerHint ?? "Unknown",
      notes,
      userId: user.id,
    })

    setSubmittingSupport(false)

    if (!result.ok) {
      showPopup(feedbackPresets.importFailed(result.message))
      return
    }

    setFailureModalOpen(false)
    clearCsvState()
    showPopup(
      persistentSuccess(
        "CSV submitted",
        "We'll review this format and work on adding support."
      )
    )
  }

  function handleTryAnotherFile() {
    resetFileInput()
    lastCsvFileRef.current = null
    setParsed([])
    setUnrecognized(false)
    setBrokerHint(null)
    setDiagnostics(null)
    fileInputRef.current?.click()
    setFailureModalOpen(false)
  }

  function handleFailureCancel() {
    setFailureModalOpen(false)
    clearCsvState()
  }

  const handleImport = async () => {
    if (parsed.length === 0) return
    if (importingRef.current || loading) return

    if (requireSelectedAccount && !selectedAccount) {
      showPopup(
        feedbackPresets.importFailed(
          "Please create or select an account before importing trades."
        )
      )
      return
    }

    try {
      await runUpload({
        title: "Importing Trades",
        execute: async (report) => {
          importingRef.current = true
          setLoading(true)
          report({ percent: 5, stage: "Reading CSV…" })

          if (!user?.id) {
            throw new Error("Please log in first.")
          }

          if (!(await ensureCsvImportAllowed())) {
            throw new Error("CSV import unavailable.")
          }

          const rateLimit = await consumeAppRateLimit("csv_import")
          if (!rateLimit.ok) {
            throw new Error(rateLimit.message)
          }

          report({ percent: 12, stage: "Matching columns…" })

          const { data: importProfile, error: profileErr } = await supabase
            .from("profiles")
            .select("has_used_initial_import")
            .eq("id", user.id)
            .single()

          if (profileErr || !importProfile) {
            console.error("Profile fetch failed:", profileErr)
            throw new Error("Could not verify account. Try again.")
          }

          const hasUsedInitialImport =
            importProfile.has_used_initial_import === true

          const parseResult = buildTradesFromParsedCsv(parsed, user.id)
          const { parsedTrades, summary, rowResults } = parseResult

          if (!parsedTrades.length) {
            setUnrecognized(isCsvFormatUnrecognized(summary))
            setBrokerHint(detectCsvBrokerHint(parsed))
            setDiagnostics(buildCsvImportDiagnostics(parsed, parseResult))
            openFailureModal("No trades could be imported from this CSV.")
            throw new Error("No trades could be imported from this CSV.")
          }

          if (csvTradesHaveFutureDate(parsedTrades)) {
            showPopup(feedbackPresets.csvImportFutureTradeDate())
            throw new Error("Trades cannot have future dates.")
          }

          setUnrecognized(false)
          if (summary.failed > 0) {
            setDiagnostics(buildCsvImportDiagnostics(parsed, parseResult))
          } else {
            setDiagnostics(null)
          }

          const tradesToInsert = parsedTrades

          if (!tradesToInsert.length) {
            throw new Error("No trades could be imported from this file.")
          }

          const isInitialImportOnRows = !hasUsedInitialImport

          report({ percent: 40, stage: "Importing trades…" })

          let error: { message?: string; details?: string; hint?: string } | null =
            null
          let insertedTradeIds: string[] = []

          if (selectedAccount) {
            const res = await insertCsvTradesWithAccount(
              supabase,
              tradesToInsert,
              selectedAccount,
              { isInitialImport: isInitialImportOnRows }
            )
            error = res.error
            const rows = res.data as { id: string }[] | null
            if (!error && rows?.length) {
              insertedTradeIds = rows.map((r) => r.id).filter(Boolean)
            }
          } else {
            const rowsToInsert = tradesInsertRowsPrivate(tradesToInsert, {
              isInitialImport: isInitialImportOnRows,
            })

            const { error: importAcctErr } = await ensureImportedCsvAccountRegistered(
              supabase,
              user.id
            )
            if (importAcctErr) {
              console.error(importAcctErr)
              throw new Error(
                "Could not register imported account row. Try again."
              )
            }

            const novelRows = await filterExistingCsvImportRows(
              supabase,
              user.id,
              rowsToInsert,
              null
            )
            if (novelRows.length === 0) {
              error = null
            } else {
              const ins = await supabase.from("trades").insert(novelRows).select("id")
              error = ins.error
              if (!ins.error && ins.data?.length) {
                insertedTradeIds = ins.data.map((r) => r.id).filter(Boolean)
              }
            }
          }

          if (error) {
            console.error("INSERT ERROR:", error)
            if (!fromError(error)) {
              showPopup(supabaseMutationFeedback(error, "Import Failed"))
            }
            throw new Error(handleSupabaseError(error))
          }

          report({ percent: 85, stage: "Finishing…" })

          if (insertedTradeIds.length > 0) {
            await reconcileBrokerImportMutation({
              userId: user.id,
              client: supabase,
              newTradeIds: insertedTradeIds,
            })
          }

          if (!hasUsedInitialImport) {
            const { error: initialImportFlagErr } = await supabase
              .from("profiles")
              .update({ has_used_initial_import: true })
              .eq("id", user.id)
            if (initialImportFlagErr) {
              console.error("mark has_used_initial_import:", initialImportFlagErr)
            } else {
              const { error: mirrorErr } =
                await mirrorAccountSettingsHasUsedInitialImport(
                  supabase,
                  user.id,
                  true
                )
              if (mirrorErr) {
                console.error(
                  "mirror account_settings.has_used_initial_import:",
                  mirrorErr
                )
              }
            }
          }

          const { error: csvFlagErr } = await markProfileCsvImportUsed(
            supabase,
            user.id
          )
          if (csvFlagErr) {
            console.error("markProfileCsvImportUsed:", csvFlagErr)
          }

          const skipped = summary.failed
          const errLines = rowResults
            .filter(
              (r): r is { ok: false; rowNumber: number; reason: string } => !r.ok
            )
            .slice(0, 5)
            .map((r) => `Row ${r.rowNumber}: ${r.reason}`)
            .join("\n")
          const importedCount = tradesToInsert.length
          const successFeedback = feedbackPresets.importSuccess(
            importedCount,
            skipped
          )
          let message = successFeedback.message as string
          if (errLines) message += `\n\n${errLines}`

          if (!delegateSuccessFeedback) {
            showPopup({ ...successFeedback, message })
          }

          setParsed([])
          setUnrecognized(false)
          setBrokerHint(null)
          setDiagnostics(null)
          setCsvSupportFile(null)
          lastCsvFileRef.current = null
          resetFileInput()
          notifyGettingStartedChecklistMaybeCompleted()
          onImportSuccess?.({
            count: importedCount,
            skipped,
            errorSummary: errLines || undefined,
          })
        },
      })
    } catch {
      // Upload manager handles retry/cancel.
    } finally {
      endImport()
    }
  }

  const isTradovateFormat = parsed.length > 0 && isTradovateCsvRow(parsed[0])

  const fileInput = (
    <input
      ref={fileInputRef}
      id={fileInputId}
      type="file"
      accept=".csv"
      disabled={loading}
      onChange={(e) => {
        const file = e.target.files?.[0]
        if (file) void handleFile(file)
      }}
      className={
        enableDragDrop
          ? "sr-only"
          : "block w-full text-sm text-gray-300 file:mr-3 file:min-h-[44px] file:rounded-lg file:border-0 file:bg-emerald-500/20 file:px-3 file:py-2.5 file:text-sm file:text-emerald-200 disabled:cursor-not-allowed disabled:opacity-60"
      }
    />
  )

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      <FeedbackModal {...feedbackModalProps} />
      <CsvImportFailureModal
        open={failureModalOpen}
        submitting={submittingSupport}
        onSubmit={() => void handleSubmitCsvSupport()}
        onTryAnother={handleTryAnotherFile}
        onCancel={handleFailureCancel}
      />
      {unrecognized ? (
        <CsvImportUnsupportedBanner brokerHint={brokerHint} />
      ) : null}

      {diagnostics ? (
        <CsvImportDiagnosticsPanel
          diagnostics={diagnostics}
          compact={compact}
          csvFile={csvSupportFile}
          brokerName={brokerHint ?? diagnostics.formatLabel}
          importedRowCount={parsed.length}
          importableRowCount={parsed.length}
          canImport={!requireSelectedAccount || Boolean(selectedAccount)}
          importDisabledHint="Select an account before importing."
          importing={loading}
          onImportRows={() => void handleImport()}
        />
      ) : null}

      {enableDragDrop ? (
        <div
          className="tt-import-v2-dropzone"
          data-active={dragActive ? "true" : "false"}
          onDragEnter={(e) => {
            e.preventDefault()
            setDragActive(true)
          }}
          onDragLeave={(e) => {
            e.preventDefault()
            setDragActive(false)
          }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault()
            setDragActive(false)
            const file = e.dataTransfer.files?.[0]
            if (file) void handleFile(file)
          }}
        >
          {fileInput}
          <p className="mb-2 font-medium text-[var(--tt-text)]">
            {selectedFileName ?? "Choose or drop a .csv file"}
          </p>
          <button
            type="button"
            disabled={loading}
            className="rounded-md border border-[var(--tt-border)] px-3 py-2 text-sm font-medium text-[var(--tt-text)]"
            onClick={() => fileInputRef.current?.click()}
          >
            Browse files
          </button>
        </div>
      ) : (
        fileInput
      )}

      {parsed.length > 0 ? (
        <p className="text-xs text-gray-400">
          Parsed {parsed.length} rows from CSV
          {isTradovateFormat ? " (Tradovate)" : ""}
        </p>
      ) : null}

      {!suppressInlineFormatHelp ? (
        !compact ? (
          <p className="text-sm text-gray-400">
            Tradovate raw exports (buyPrice / sellPrice) or flexible broker CSV: headers like Date /
            Trade Date, Symbol / Ticker, Direction / Side, PnL / Realized P&L, optional entry/exit,
            contracts, session, account fields.
          </p>
        ) : (
          <p className="text-xs text-gray-400">
            Tradovate exports or flexible CSV with date, symbol, side, and P&amp;L columns.
          </p>
        )
      ) : null}

      {parsed.length > 0 && !compact && !hideRawJsonPreview ? (
        <pre className="max-h-40 overflow-auto bg-black/40 p-2 text-xs">
          {JSON.stringify(parsed[0], null, 2)}
        </pre>
      ) : null}

      {parsed.length > 0 && (
        <div
          className={`overflow-x-auto rounded-lg border border-white/10 bg-[#111827]/80 ${compact ? "max-h-28" : "max-h-40"}`}
        >
          <table className="w-full text-sm">
            <thead>
              <tr className="text-gray-400">
                <th className="p-2 text-left">Date</th>
                <th className="p-2 text-left">Ticker</th>
                <th className="p-2 text-left">Direction</th>
                <th className="p-2 text-left">PnL</th>
              </tr>
            </thead>
            <tbody>
              {parsed.slice(0, compact ? 5 : 10).map((t, i) => {
                const mapped = isTradovateFormat ? null : mapCsvHeadersToFields(t)
                return (
                  <tr key={i} className="border-t border-white/10">
                    <td className="p-2">
                      {isTradovateFormat ? t["boughtTimestamp"] || "-" : mapped?.date || "—"}
                    </td>
                    <td className="p-2">
                      {isTradovateFormat ? t["symbol"] || "-" : mapped?.symbol || "—"}
                    </td>
                    <td className="p-2">
                      {isTradovateFormat
                        ? Number(t["sellPrice"]) > Number(t["buyPrice"])
                          ? "Long"
                          : "Short"
                        : mapped?.direction || "—"}
                    </td>
                    <td className="p-2">
                      {isTradovateFormat ? (t["pnl"] ?? "-") : mapped?.pnl ?? "—"}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {parsed.length > 0 && !diagnostics ? (
        <button
          type="button"
          onClick={() => void handleImport()}
          disabled={loading || (requireSelectedAccount && !selectedAccount)}
          className={
            importButtonClassName ??
            "w-full rounded-xl bg-blue-500 px-4 py-2.5 font-semibold text-white transition hover:bg-blue-600 disabled:opacity-60 disabled:hover:bg-blue-500"
          }
        >
          {loading ? "Importing trades…" : "Import trades"}
        </button>
      ) : null}
    </div>
  )
}
