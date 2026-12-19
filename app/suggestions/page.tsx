"use client"

import "../utilityDesktopTheme.css"
import { useState } from "react"
import { supabase } from "../../lib/supabaseClient"
import { prepareImageForUpload } from "@/lib/imagePreparation"
import { optimizedStorageObjectPath } from "@/lib/storageOptimizedMedia"
import { validateImageUpload } from "@/lib/uploadValidation"
import { useToast } from "@/app/components/ui"
import { useUserProfile } from "@/lib/useUserProfile"
import { handleSupabaseError } from "@/lib/handleSupabaseError"
import type { TableInsert } from "@/lib/supabaseTypes"
import { USER_FACING_ERROR_MESSAGES } from "@/lib/userFacingError"
import {
  submissionFormCard,
  submissionInput,
  submissionPageShell,
  submissionSubmitButton,
  submissionTextarea,
} from "@/lib/submissionFormStyles"
import { authUtilityPresentationRootProps } from "@/lib/authenticatedUtilityPageShell"

export default function SuggestionsPage() {
  const toast = useToast()
  const { user } = useUserProfile()
  const [note, setNote] = useState("")
  const [image, setImage] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!note.trim() || !image) return

    setLoading(true)

    if (!user?.id) {
      toast.error("Please log in first.")
      setLoading(false)
      return
    }

    let uploadFile: File
    try {
      uploadFile = await prepareImageForUpload("attachment", image)
    } catch (prepareError) {
      toast.error(
        prepareError instanceof Error
          ? prepareError.message
          : "Couldn't prepare that image."
      )
      setLoading(false)
      return
    }
    const fileName = optimizedStorageObjectPath(user.id, "jpg")

    const { error: uploadError } = await supabase.storage
      .from("suggestions")
      .upload(fileName, uploadFile)

    if (uploadError) {
      console.error("[suggestions] upload failed", uploadError)
      toast.error(
        handleSupabaseError(
          uploadError,
          USER_FACING_ERROR_MESSAGES.FILE_UPLOAD_FAILED
        )
      )
      setLoading(false)
      return
    }

    const { data: publicUrl } = supabase.storage
      .from("suggestions")
      .getPublicUrl(fileName)

    const insertPayload = {
      user_id: user.id,
      message: note.trim(),
      screenshot_url: publicUrl.publicUrl,
      status: "open",
    } satisfies TableInsert<"feedback_submissions">

    const { error: insertError } = await supabase
      .from("feedback_submissions")
      .insert(insertPayload)

    if (insertError) {
      console.error("[suggestions] insert failed", insertError)
      toast.error(handleSupabaseError(insertError))
      setLoading(false)
      return
    }

    setNote("")
    setImage(null)
    toast.success("Feedback submitted")
    setLoading(false)
  }

  return (
    <>
      <div
        {...authUtilityPresentationRootProps}
        className={`tt-phase4-dark ${submissionPageShell} px-6 py-10`}
      >
        <div className="mx-auto w-full max-w-xl">
          <form onSubmit={handleSubmit} className={`${submissionFormCard} p-8`}>
            <h1 className="mb-6 text-center text-2xl font-semibold text-[color:var(--tt-accent)] max-md:hidden">
              Submit a Suggestion
            </h1>

            <label className="mb-2 block text-sm text-[color:var(--tt-text-muted)]">
              Screenshot
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (!file) {
                  setImage(null)
                  return
                }
                const validationError = validateImageUpload(file)
                if (validationError) {
                  toast.error(validationError)
                  e.target.value = ""
                  setImage(null)
                  return
                }
                setImage(file)
              }}
              className={`${submissionInput} mb-4 file:mr-3 file:rounded-lg file:border-0 file:bg-[color:var(--tt-accent)] file:px-3 file:py-2 file:text-[color:var(--tt-on-accent)]`}
            />

            <label className="mb-2 block text-sm text-[color:var(--tt-text-muted)]">
              Feedback Is Greatly Appreciated
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Tell us what to improve..."
              rows={5}
              className={`${submissionTextarea} mb-6`}
            />

            <button
              type="submit"
              disabled={loading || !note.trim() || !image}
              className={submissionSubmitButton}
            >
              {loading ? "Submitting..." : "Submit"}
            </button>
          </form>
        </div>
      </div>
    </>
  )
}
