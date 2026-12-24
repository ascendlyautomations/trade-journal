"use client"

import type { ReactNode } from "react"
import { useCallback, useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import StarRatingInput from "@/app/components/beta/StarRatingInput"
import {
  fetchMyUserReview,
  saveUserReview,
  type UserReviewRow,
} from "@/lib/userReviews"
import {
  submissionFormCard,
  submissionFormIntro,
  submissionInput,
  submissionLabel,
  submissionMessageError,
  submissionMessageSuccess,
  submissionSubmitButton,
  submissionTextarea,
} from "@/lib/submissionFormStyles"
import { useUserProfile } from "@/lib/useUserProfile"

const REVIEW_MIN = 50
const REVIEW_MAX = 400

export default function UserReviewForm() {
  const router = useRouter()
  const { user, profile } = useUserProfile()
  const submittingRef = useRef(false)
  const [loading, setLoading] = useState(true)
  const [existing, setExisting] = useState<UserReviewRow | null>(null)
  const [rating, setRating] = useState(5)
  const [title, setTitle] = useState("")
  const [review, setReview] = useState("")
  const [wouldRecommend, setWouldRecommend] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)

  const resetBusyState = useCallback(() => {
    setError(null)
    setSuccess(false)
    setBusy(false)
  }, [])

  useEffect(() => {
    if (!user?.id) {
      setLoading(false)
      return
    }

    let cancelled = false
    setLoading(true)
    resetBusyState()

    void (async () => {
      const { data: row, error: fetchError } = await fetchMyUserReview(user.id)
      if (cancelled) return

      if (fetchError) {
        setError("Could not load your review. Please refresh and try again.")
        setLoading(false)
        return
      }

      if (row) {
        setExisting(row)
        setRating(row.rating)
        setTitle(row.title ?? "")
        setReview(row.review)
        setWouldRecommend(row.would_recommend)
      }

      setLoading(false)
    })()

    return () => {
      cancelled = true
    }
  }, [resetBusyState, user?.id])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submittingRef.current || busy || success || loading) return

    submittingRef.current = true
    setBusy(true)
    setError(null)

    try {
      const authUserId = user?.id
      if (!authUserId) {
        router.push("/login")
        return
      }

      if (!profile?.username) {
        setError("Could not load your profile. Try again.")
        return
      }

      const result = await saveUserReview(
        authUserId,
        {
          rating,
          title,
          review,
          would_recommend: wouldRecommend,
        },
        {
          username: profile.username,
          avatar_url: profile.avatar_url,
        },
        existing
      )

      if (!result.ok) {
        setError(result.message)
        return
      }

      setExisting(result.row)
      setSuccess(true)
    } finally {
      submittingRef.current = false
      setBusy(false)
    }
  }

  const statusNote = existing
    ? existing.status === "approved"
      ? "Your review is approved and may appear on the homepage when featured."
      : existing.status === "rejected"
        ? "Your review was not approved. You can edit and resubmit for review."
        : "Your review is pending review. Edits will require re-approval."
    : "Your review will be reviewed before it appears on the homepage."

  const reviewLength = review.trim().length

  if (loading) {
    return (
      <MotionlessCard>
        <p className="py-6 text-center text-sm text-[color:var(--tt-text-muted)]">
          Loading your review…
        </p>
      </MotionlessCard>
    )
  }

  if (success) {
    return (
      <MotionlessCard>
        <p className={submissionMessageSuccess}>
          Thank you! Your review was saved and sent for review.
        </p>
      </MotionlessCard>
    )
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className={submissionFormCard}
    >
      <p className={submissionFormIntro}>{statusNote}</p>

      <div>
        <span className={submissionLabel}>Overall rating</span>
        <StarRatingInput value={rating} onChange={setRating} disabled={busy} />
      </div>

      <div>
        <label htmlFor="user-review-title" className={submissionLabel}>
          Title <span className="text-[color:var(--tt-text-muted)]">(optional)</span>
        </label>
        <input
          id="user-review-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder='Short headline, e.g. "Exactly what I needed"'
          maxLength={120}
          className={submissionInput}
          disabled={busy}
        />
      </div>

      <div>
        <label htmlFor="user-review-body" className={submissionLabel}>
          Review
        </label>
        <textarea
          id="user-review-body"
          value={review}
          onChange={(e) => setReview(e.target.value)}
          placeholder="Tell us honestly what you think about TradeTraxs…"
          rows={5}
          minLength={REVIEW_MIN}
          maxLength={REVIEW_MAX}
          className={submissionTextarea}
          disabled={busy}
          required
        />
        <p className="text-xs text-[color:var(--tt-text-muted)]">
          Recommended length: {REVIEW_MIN}–{REVIEW_MAX} characters ({reviewLength}/
          {REVIEW_MAX})
        </p>
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-sm text-[color:var(--tt-text-secondary)]">
        <input
          type="checkbox"
          checked={wouldRecommend}
          onChange={(e) => setWouldRecommend(e.target.checked)}
          disabled={busy}
          className="mt-0.5 h-4 w-4 shrink-0 rounded border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-accent)] focus:ring-2 focus:ring-[color:var(--tt-ring)]"
        />
        <span>I would recommend TradeTraxs to another trader.</span>
      </label>

      {error ? <p className={submissionMessageError}>{error}</p> : null}

      <button type="submit" disabled={busy} className={submissionSubmitButton}>
        {busy ? "Submitting…" : existing ? "Update review" : "Submit review"}
      </button>
    </form>
  )
}

function MotionlessCard({ children }: { children: ReactNode }) {
  return <div className={submissionFormCard}>{children}</div>
}