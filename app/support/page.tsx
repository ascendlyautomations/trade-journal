"use client"

import "../utilityDesktopTheme.css"
import { useCallback, useEffect, useRef, useState } from "react"
import CustomSelect from "@/app/components/CustomSelect"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabaseClient"
import { prepareImageForUpload } from "@/lib/imagePreparation"
import { optimizedStorageObjectPath } from "@/lib/storageOptimizedMedia"
import { validateImageUpload } from "@/lib/uploadValidation"
import { notifyAdminSubmission } from "@/lib/notifyAdminSubmission"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import { USER_FACING_ERROR_MESSAGES } from "@/lib/userFacingError"
import SubmissionHistorySection from "@/app/components/support/SubmissionHistorySection"
import SupportSubmissionShell from "@/app/components/support/SupportSubmissionShell"
import {
  submissionFileBrowse,
  submissionFilePicker,
  submissionFormCard,
  submissionFormIntro,
  submissionHistoryItem,
  submissionHistoryList,
  submissionInput,
  submissionLabel,
  submissionMessageError,
  submissionMessageSuccess,
  submissionSelect,
  submissionStatusPill,
  submissionSubmitButton,
  submissionTextarea,
} from "@/lib/submissionFormStyles"
import { useUserProfile } from "@/lib/useUserProfile"

const CATEGORIES = [
  { value: "bug", label: "Bug" },
  { value: "account", label: "Account" },
  { value: "billing", label: "Billing" },
  { value: "csv_import", label: "CSV Import" },
  { value: "feature_request", label: "Feature Request" },
  { value: "general", label: "General" },
] as const

type SupportRow = {
  id: string
  subject: string
  status: string | null
  created_at: string | null
}

export default function SupportPage() {
  const router = useRouter()
  const { user, loading: profileLoading } = useUserProfile()
  const [category, setCategory] = useState<string>("general")
  const [subject, setSubject] = useState("")
  const [message, setMessage] = useState("")
  const [image, setImage] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const [history, setHistory] = useState<SupportRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)

  const loadHistory = useCallback(async (userId: string) => {
    setHistoryLoading(true)
    const { data, error: qErr } = await supabase
      .from("support_tickets")
      .select("id, subject, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25)

    if (qErr) {
      console.error("[support] history fetch failed", qErr)
      setHistory([])
    } else {
      setHistory((data as SupportRow[]) || [])
    }
    setHistoryLoading(false)
  }, [])

  useEffect(() => {
    if (profileLoading) return
    if (!user?.id) {
      setHistory([])
      setHistoryLoading(false)
      return
    }
    void loadHistory(user.id)
  }, [loadHistory, profileLoading, user?.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!subject.trim() || !message.trim()) return

    setLoading(true)
    setSuccess("")
    setError("")

    if (!user?.id) {
      setLoading(false)
      router.push("/login")
      return
    }

    let screenshotUrl: string | null = null
    if (image) {
      let uploadFile: File
      try {
        uploadFile = await prepareImageForUpload("attachment", image)
      } catch (prepareError) {
        setError(
          prepareError instanceof Error
            ? prepareError.message
            : "Couldn't prepare that image."
        )
        setLoading(false)
        return
      }
      const filePath = optimizedStorageObjectPath(`support/${user.id}`, "jpg")
      const { error: uploadError } = await supabase.storage
        .from("screenshots")
        .upload(filePath, uploadFile, { upsert: false })

      if (uploadError) {
        console.error("[support] upload failed", uploadError)
        setError(
          handleSupabaseError(
            uploadError,
            USER_FACING_ERROR_MESSAGES.FILE_UPLOAD_FAILED
          )
        )
        setLoading(false)
        return
      }

      const { data: publicData } = supabase.storage.from("screenshots").getPublicUrl(filePath)
      screenshotUrl = publicData.publicUrl
    }

    const { data, error: insertError } = await supabase
      .from("support_tickets")
      .insert({
        user_id: user.id,
        email: user.email ?? null,
        category,
        subject: subject.trim(),
        message: message.trim(),
        screenshot_url: screenshotUrl,
        status: "open",
        priority: "normal",
        viewed: false,
      })
      .select("id")
      .single()

    if (insertError) {
      console.error("[support] insert failed", insertError)
      setError(handleSupabaseError(insertError))
      setLoading(false)
      return
    }

    if (data?.id) {
      notifyAdminSubmission("support_ticket", data.id)
    }

    setSubject("")
    setMessage("")
    setImage(null)
    setSuccess("Your support request was submitted. We will review it as soon as possible.")
    setLoading(false)
    await loadHistory(user.id)
  }

  return (
    <SupportSubmissionShell>
          <form onSubmit={handleSubmit} className={submissionFormCard}>
            <p className={submissionFormIntro}>
              Submit a support request and we&apos;ll review it as soon as possible.
            </p>

            <label className={submissionLabel}>Category</label>
            <CustomSelect
              value={category}
              onChange={setCategory}
              triggerClassName={submissionSelect}
              options={CATEGORIES.map((c) => ({
                label: c.label,
                value: c.value,
              }))}
            />

            <label className={submissionLabel}>Subject</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary of your issue"
              className={submissionInput}
            />

            <label className={submissionLabel}>Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Describe what happened and what you need."
              rows={5}
              className={submissionTextarea}
            />

            <label className={submissionLabel}>Screenshot (optional)</label>
            <label className={submissionFilePicker}>
              <span className="truncate">{image ? image.name : "Choose an image..."}</span>
              <span className={submissionFileBrowse}>Browse</span>
              <input
                type="file"
                accept="image/*"
                ref={imageInputRef}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (!file) {
                    setImage(null)
                    return
                  }
                  const validationError = validateImageUpload(file)
                  if (validationError) {
                    setError(validationError)
                    e.target.value = ""
                    setImage(null)
                    return
                  }
                  setError("")
                  setImage(file)
                }}
                className="hidden"
              />
            </label>

            {error ? <p className={submissionMessageError}>{error}</p> : null}
            {success ? <p className={submissionMessageSuccess}>{success}</p> : null}

            <button
              type="submit"
              disabled={loading || !subject.trim() || !message.trim()}
              className={submissionSubmitButton}
            >
              {loading ? "Submitting..." : "Submit request"}
            </button>
          </form>

          <SubmissionHistorySection
            title="Your recent requests"
            subtitle="Subject, status, and date for tickets you opened."
          >
            {historyLoading ? (
              <p className="mt-4 text-sm text-[color:var(--tt-text-muted)]">Loading…</p>
            ) : !history.length ? (
              <p className="mt-4 text-sm text-[color:var(--tt-text-muted)]">
                No support requests yet.
              </p>
            ) : (
              <ul className={submissionHistoryList}>
                {history.map((row) => (
                  <li key={row.id} className={submissionHistoryItem}>
                    <span className="font-medium text-[color:var(--tt-text)]">
                      {row.subject}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--tt-text-muted)]">
                      <span className={submissionStatusPill}>
                        {row.status || "open"}
                      </span>
                      <span className="tabular-nums">
                        {row.created_at ? new Date(row.created_at).toLocaleString() : "—"}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </SubmissionHistorySection>
    </SupportSubmissionShell>
  )
}
