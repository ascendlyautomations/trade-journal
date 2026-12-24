"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import CustomSelect from "@/app/components/CustomSelect"
import {
  BUG_REPORT_SEVERITY_OPTIONS,
  captureBrowserInfo,
  capturePageUrl,
  submitBugReport,
  type BugReportSeverity,
} from "@/lib/bugReports"
import {
  submissionDiagnosticBox,
  submissionFileBrowse,
  submissionFilePicker,
  submissionFormCard,
  submissionFormIntro,
  submissionInput,
  submissionLabel,
  submissionMessageError,
  submissionMessageSuccess,
  submissionSelect,
  submissionSubmitButton,
  submissionTextarea,
} from "@/lib/submissionFormStyles"
import { validateImageUpload } from "@/lib/uploadValidation"
import { useUserProfile } from "@/lib/useUserProfile"

export default function BugReportForm() {
  const router = useRouter()
  const { user } = useUserProfile()
  const submittingRef = useRef(false)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [severity, setSeverity] = useState<BugReportSeverity>("medium")
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [pageUrl, setPageUrl] = useState("")
  const [browserInfo, setBrowserInfo] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  useEffect(() => {
    setPageUrl(capturePageUrl())
    setBrowserInfo(captureBrowserInfo())
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submittingRef.current || busy || success) return

    submittingRef.current = true
    setBusy(true)
    setError(null)
    setSuccess(false)

    try {
      if (!user?.id) {
        router.push("/login")
        return
      }

      const result = await submitBugReport(user.id, {
        title,
        description,
        severity,
        screenshotFile: screenshot,
        pageUrl,
        browserInfo,
      })

      if (!result.ok) {
        setError(result.message)
        setBusy(false)
        return
      }

      setTitle("")
      setDescription("")
      setSeverity("medium")
      setScreenshot(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }
      setSuccess(true)
      setPageUrl(capturePageUrl())
      setBrowserInfo(captureBrowserInfo())
    } finally {
      submittingRef.current = false
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className={submissionFormCard}>
      <p className={submissionFormIntro}>
        Help us improve TradeTraxs. Page and browser details are captured
        automatically.
      </p>

      {success ? (
        <p className={submissionMessageSuccess}>
          Thanks. Your report was submitted.
        </p>
      ) : null}

      <label className={submissionLabel} htmlFor="bug-title">
            Title
          </label>
          <input
            id="bug-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            maxLength={200}
            disabled={busy}
            className={submissionInput}
            placeholder="Short summary of the issue"
          />

          <label className={submissionLabel} htmlFor="bug-description">
            Description
          </label>
          <textarea
            id="bug-description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
            rows={5}
            disabled={busy}
            className={submissionTextarea}
            placeholder="What happened? What did you expect? Steps to reproduce?"
          />

          <label className={submissionLabel} htmlFor="bug-severity">
            Severity
          </label>
          <CustomSelect
            id="bug-severity"
            value={severity}
            onChange={(val) => setSeverity(val as BugReportSeverity)}
            disabled={busy}
            triggerClassName={submissionSelect}
            options={BUG_REPORT_SEVERITY_OPTIONS.map((opt) => ({
              label: opt.label,
              value: opt.value,
            }))}
          />

          <label className={submissionLabel} htmlFor="bug-screenshot">
            Screenshot (optional)
          </label>
          <label className={submissionFilePicker}>
            <span className="truncate">
              {screenshot ? screenshot.name : "Choose an image..."}
            </span>
            <span className={submissionFileBrowse}>Browse</span>
            <input
              ref={fileInputRef}
              id="bug-screenshot"
              type="file"
              accept="image/*"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) {
                  setScreenshot(null)
                  return
                }
                const validationError = validateImageUpload(file)
                if (validationError) {
                  setError(validationError)
                  e.target.value = ""
                  setScreenshot(null)
                  return
                }
                setError(null)
                setScreenshot(file)
              }}
              className="hidden"
            />
          </label>

          <div className={submissionDiagnosticBox}>
            <p>
              <span className="font-medium text-[color:var(--tt-text-secondary)]">
                Page:
              </span>{" "}
              {pageUrl || "—"}
            </p>
            <p className="mt-1 break-all">
              <span className="font-medium text-[color:var(--tt-text-secondary)]">
                Browser:
              </span>{" "}
              {browserInfo || "—"}
            </p>
          </div>

          {error ? <p className={submissionMessageError}>{error}</p> : null}

      <button
        type="submit"
        disabled={busy || !title.trim() || !description.trim()}
        className={submissionSubmitButton}
      >
        {busy ? "Submitting…" : "Submit report"}
      </button>
    </form>
  )
}