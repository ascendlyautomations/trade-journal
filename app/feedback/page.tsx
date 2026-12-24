"use client"

import "../utilityDesktopTheme.css"
import { useCallback, useEffect, useRef, useState } from "react"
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
  submissionStatusPill,
  submissionSubmitButton,
  submissionTextarea,
} from "@/lib/submissionFormStyles"
import { useUserProfile } from "@/lib/useUserProfile"

type FeedbackRow = {
  id: string
  subject: string | null
  message: string
  status: string | null
  created_at: string | null
}

function feedbackRowLabel(row: FeedbackRow): string {
  const subject = row.subject?.trim()
  if (subject) return subject
  const preview = row.message.trim().replace(/\s+/g, " ")
  if (!preview) return "Feedback"
  return preview.length > 80 ? `${preview.slice(0, 80)}…` : preview
}

export default function FeedbackPage() {
  const router = useRouter()
  const { user, loading: profileLoading } = useUserProfile()
  const [subject, setSubject] = useState("")
  const [message, setMessage] = useState("")
  const [image, setImage] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const submittingRef = useRef(false)
  const [success, setSuccess] = useState("")
  const [error, setError] = useState("")
  const imageInputRef = useRef<HTMLInputElement | null>(null)
  const [history, setHistory] = useState<FeedbackRow[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)

  const loadHistory = useCallback(async (userId: string) => {
    setHistoryLoading(true)
    const { data, error: qErr } = await supabase
      .from("feedback_submissions")
      .select("id, subject, message, status, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25)

    if (qErr) {
      console.error("[feedback] history fetch failed", qErr)
      setHistory([])
    } else {
      setHistory((data as FeedbackRow[]) || [])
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
    if (!message.trim() || submittingRef.current || loading) return

    submittingRef.current = true
    setLoading(true)
    setSuccess("")
    setError("")

    try {
      if (!user?.id) {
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
          return
        }
        const filePath = optimizedStorageObjectPath(`feedback/${user.id}`, "jpg")
        const { error: uploadError } = await supabase.storage
          .from("screenshots")
          .upload(filePath, uploadFile, { upsert: false })

        if (uploadError) {
          console.error("[feedback] upload failed", uploadError)
          setError(
            handleSupabaseError(
              uploadError,
              USER_FACING_ERROR_MESSAGES.FILE_UPLOAD_FAILED
            )
          )
          return
        }

        const { data: publicData } = supabase.storage
          .from("screenshots")
          .getPublicUrl(filePath)
        screenshotUrl = publicData.publicUrl
      }

      const { data, error: insertError } = await supabase
        .from("feedback_submissions")
        .insert({
          user_id: user.id,
          email: user.email ?? null,
          subject: subject.trim() || null,
          message: message.trim(),
          screenshot_url: screenshotUrl,
          status: "open",
        })
        .select("id")
        .single()

      if (insertError) {
        console.error("[feedback] insert failed", insertError)
        setError(handleSupabaseError(insertError))
        return
      }

      if (data?.id) {
        notifyAdminSubmission("feedback_submission", data.id)
      }

      setSubject("")
      setMessage("")
      setImage(null)
      setSuccess("Feedback submitted. Thank you!")
      await loadHistory(user.id)
    } finally {
      submittingRef.current = false
      setLoading(false)
    }
  }

  return (
    <SupportSubmissionShell>
          <form onSubmit={handleSubmit} className={submissionFormCard}>
            <p className={submissionFormIntro}>
              Tell us what you want changed or improved.
            </p>

            <label className={submissionLabel}>Subject (optional)</label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Short summary"
              className={submissionInput}
            />

            <label className={submissionLabel}>Message</label>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="What should we change?"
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
              disabled={loading || !message.trim()}
              className={submissionSubmitButton}
            >
              {loading ? "Submitting..." : "Submit Feedback"}
            </button>
          </form>

          <SubmissionHistorySection
            title="Your recent feedback"
            subtitle="Subject, status, and date for feedback you submitted."
          >
            {historyLoading ? (
              <p className="mt-4 text-sm text-[color:var(--tt-text-muted)]">Loading…</p>
            ) : !history.length ? (
              <p className="mt-4 text-sm text-[color:var(--tt-text-muted)]">
                No feedback submitted yet.
              </p>
            ) : (
              <ul className={submissionHistoryList}>
                {history.map((row) => (
                  <li key={row.id} className={submissionHistoryItem}>
                    <span className="font-medium text-[color:var(--tt-text)]">
                      {feedbackRowLabel(row)}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[color:var(--tt-text-muted)]">
                      <span className={submissionStatusPill}>
                        {row.status || "open"}
                      </span>
                      <span className="tabular-nums">
                        {row.created_at
                          ? new Date(row.created_at).toLocaleString()
                          : "—"}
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
