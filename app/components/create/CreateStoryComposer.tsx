"use client"

import type { ChangeEvent } from "react"
import { isExploreWriteBlocked } from "@/lib/exploreWriteGuard"
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react"
import StoryEditorPanel from "@/app/components/create/StoryEditorPanel"
import { FeedbackModal, useAppFeedback } from "@/app/components/ui"
import { isDemoModeActive } from "@/lib/demo/demoMode"
import { requestDemoSignup } from "@/lib/demo/requestDemoSignup"
import { prepareStoryForPublish } from "@/lib/storyEditor/prepareStoryForPublish"
import { validateStoryVideoDurationForPreview } from "@/lib/storyComposeEntry"
import StoryCreateWorkspace from "@/app/components/create/StoryCreateWorkspace"
import { useStoryEditorState } from "@/lib/storyEditor/useStoryEditorState"
import { publishStory } from "@/lib/publishStory"
import {
  createStoryPreviewUrl,
  revokeStoryPreviewUrl,
  validateStorySourceFile,
} from "@/lib/storyComposeHelpers"
import { supabase } from "@/lib/supabaseClient"
import { useUploadProgress } from "@/lib/uploadProgress/UploadProgressProvider"
import { useUserProfile } from "@/lib/UserProfileProvider"
import { useRegisterCreatePagePrimary } from "@/app/components/create/registerCreatePagePrimary"
import type { CreatePagePrimaryRegistration } from "@/app/components/create/useCreatePagePrimaryAction"
import { isPhoneWebTouchTarget } from "@/lib/mobileWebTouch"
import { feedbackToast } from "@/lib/feedbackPresets"
import {
  CREATE_V2_ATTACHMENT_BUTTON_CLASS,
  CREATE_V2_MEDIA_PICKER_CARD_CLASS,
} from "@/lib/createFormUi"

function subscribePhoneWeb(onChange: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return () => {}
  }
  const media = window.matchMedia("(max-width: 767px)")
  media.addEventListener("change", onChange)
  return () => media.removeEventListener("change", onChange)
}

export type CreateStoryComposerProps = {
  layout: "page" | "modal"
  open?: boolean
  onClose?: () => void
  onPosted?: () => void
  registerPrimary?: (update: CreatePagePrimaryRegistration) => void
}

export default function CreateStoryComposer({
  layout,
  open = true,
  onClose,
  onPosted,
  registerPrimary,
}: CreateStoryComposerProps) {
  const { user, profile } = useUserProfile()
  const userId = user?.id ?? null
  const phoneWeb = useSyncExternalStore(
    subscribePhoneWeb,
    isPhoneWebTouchTarget,
    () => false
  )
  const { toast, showBlockingFeedback, feedbackModalProps } = useAppFeedback()
  const { runUpload } = useUploadProgress()
  const storyEditor = useStoryEditorState()
  const {
    canvas: storyCanvas,
    canvasSize: storyCanvasSize,
    resetCanvas: resetStoryCanvas,
  } = storyEditor

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [pendingStoryFile, setPendingStoryFile] = useState<File | null>(null)
  const [pendingStoryPreviewUrl, setPendingStoryPreviewUrl] = useState<
    string | null
  >(null)
  const [showEditorIntro, setShowEditorIntro] = useState(false)
  const [postingStory, setPostingStory] = useState(false)
  const postingStoryRef = useRef(false)
  const uploadingStoryRef = useRef(false)

  const storyProfile =
    profile && userId
      ? {
          id: userId,
          username: profile.username,
          avatar_url: profile.avatar_url,
        }
      : null

  const reset = useCallback(() => {
    revokeStoryPreviewUrl(pendingStoryPreviewUrl)
    setPendingStoryPreviewUrl(null)
    setPendingStoryFile(null)
    setShowEditorIntro(false)
    resetStoryCanvas()
  }, [pendingStoryPreviewUrl, resetStoryCanvas])

  const enterStoryEditor = useCallback(
    (file: File) => {
      void (async () => {
        const validationError = validateStorySourceFile(file)
        if (validationError) {
          toast.error({ message: validationError })
          return
        }
        const preview = createStoryPreviewUrl(file)
        const durationError = await validateStoryVideoDurationForPreview(
          file,
          preview
        )
        if (durationError) {
          revokeStoryPreviewUrl(preview)
          toast.error({ message: durationError })
          return
        }
        revokeStoryPreviewUrl(pendingStoryPreviewUrl)
        resetStoryCanvas()
        setPendingStoryFile(file)
        setPendingStoryPreviewUrl(preview)
        setShowEditorIntro(true)
      })()
    },
    [pendingStoryPreviewUrl, resetStoryCanvas, toast]
  )

  const handleFileSelect = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      e.target.value = ""
      if (!file || !userId) return
      enterStoryEditor(file)
    },
    [enterStoryEditor, userId]
  )

  const handlePostStory = useCallback(async () => {
    if (isExploreWriteBlocked()) {
      requestDemoSignup("upload")
      return
    }
    if (
      !pendingStoryFile ||
      !userId ||
      postingStoryRef.current ||
      postingStory ||
      uploadingStoryRef.current
    ) {
      return
    }

    uploadingStoryRef.current = true

    try {
      const publishPayload = await prepareStoryForPublish(
        pendingStoryFile,
        storyCanvas,
        storyCanvasSize
      )

      await runUpload({
        title: "Uploading Story",
        onDismissCompose: () => {
          reset()
          onClose?.()
        },
        execute: async (report) => {
          postingStoryRef.current = true
          setPostingStory(true)

          const result = await publishStory(supabase, userId, publishPayload.uploadFile, {
            onProgress: report,
            textOverlays: publishPayload.textOverlays,
          })

          if (!result.ok) {
            throw new Error(result.message)
          }

          toast.success(feedbackToast.storyUploaded())
          reset()
          onPosted?.()
          onClose?.()
        },
      })
    } catch (error) {
      toast.error({
        message:
          error instanceof Error ? error.message : "Couldn't post story",
      })
    } finally {
      postingStoryRef.current = false
      setPostingStory(false)
      uploadingStoryRef.current = false
    }
  }, [
    pendingStoryFile,
    userId,
    postingStory,
    runUpload,
    reset,
    onClose,
    onPosted,
    toast,
    storyCanvas,
    storyCanvasSize,
  ])

  const canPost = !!pendingStoryFile && !!pendingStoryPreviewUrl

  useRegisterCreatePagePrimary({
    enabled: layout === "page",
    registerPrimary,
    action: handlePostStory,
    canAct: canPost,
    busy: postingStory,
  })

  useEffect(() => {
    return () => revokeStoryPreviewUrl(pendingStoryPreviewUrl)
  }, [pendingStoryPreviewUrl])

  if (layout === "modal" && !open) return null

  const uploadZone = (
    <>
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*,video/mp4,video/quicktime,.mp4,.mov"
        className="hidden"
        onChange={handleFileSelect}
      />
      {!pendingStoryPreviewUrl || !pendingStoryFile ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className={
            layout === "page"
              ? CREATE_V2_MEDIA_PICKER_CARD_CLASS
              : "tt-create-media-picker flex w-full flex-col items-center justify-center gap-2 border border-dashed px-4 py-10 text-center transition border-white/20 bg-white/5 hover:border-emerald-400/40 hover:bg-emerald-500/10"
          }
        >
          <span className="text-2xl" aria-hidden>
            📷
          </span>
          <span className="text-sm font-medium text-[color:var(--tt-text)]">
            Add photo or video
          </span>
          <span className="max-w-sm text-xs text-[color:var(--tt-text-muted)]">
            {phoneWeb
              ? "Tap to choose from your library. Add text in the editor before posting."
              : "Drag to reposition, pinch or Ctrl+scroll to zoom, then add text before posting."}
          </span>
        </button>
      ) : layout === "page" ? (
        <StoryCreateWorkspace
          sidePanel={
            <div className="space-y-3">
              <button
                type="button"
                disabled={postingStory}
                onClick={() => fileInputRef.current?.click()}
                className={`${CREATE_V2_ATTACHMENT_BUTTON_CLASS} w-full`}
              >
                Change media
              </button>
              <StoryEditorPanel
                storyFile={pendingStoryFile}
                imageUrl={pendingStoryPreviewUrl}
                editor={storyEditor}
                profile={storyProfile}
                showFeedPreview
                layout="page"
                surface="controls"
                showEditorIntro={showEditorIntro}
                onDismissEditorIntro={() => setShowEditorIntro(false)}
              />
            </div>
          }
          editor={
            <StoryEditorPanel
              storyFile={pendingStoryFile}
              imageUrl={pendingStoryPreviewUrl}
              editor={storyEditor}
              profile={storyProfile}
              layout="page"
              surface="canvas"
              showEditorIntro={showEditorIntro}
              onDismissEditorIntro={() => setShowEditorIntro(false)}
            />
          }
        />
      ) : (
        <div className="space-y-4">
          <StoryEditorPanel
            storyFile={pendingStoryFile}
            imageUrl={pendingStoryPreviewUrl}
            editor={storyEditor}
            profile={storyProfile}
            layout="compact"
            showEditorIntro={showEditorIntro}
            onDismissEditorIntro={() => setShowEditorIntro(false)}
          />
          <button
            type="button"
            disabled={postingStory}
            onClick={() => fileInputRef.current?.click()}
            className={`${CREATE_V2_ATTACHMENT_BUTTON_CLASS} w-full disabled:opacity-50`}
          >
            Change media
          </button>
        </div>
      )}
      <FeedbackModal {...feedbackModalProps} />
    </>
  )

  if (layout === "page") {
    return uploadZone
  }

  return (
    <div className="tt-pres-overlay-backdrop fixed inset-0 z-[100] flex items-center justify-center bg-overlay p-4 ui-theme-backdrop">
      <div className="tt-pres-overlay-panel max-h-[90vh] w-full max-w-md overflow-y-auto rounded-[var(--tt-radius-xl)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-6 text-[color:var(--tt-text)] shadow-[var(--tt-shadow-elevated)]">
        <h2 className="mb-4 text-lg font-semibold text-[color:var(--tt-text)]">Create Story</h2>
        {uploadZone}
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              reset()
              onClose?.()
            }}
            className="flex-1 rounded-lg border border-white/10 bg-white/5 py-2 text-sm text-gray-200"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canPost || postingStory}
            onClick={() => void handlePostStory()}
            className="flex-1 rounded-lg bg-blue-500 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Post Story
          </button>
        </div>
      </div>
    </div>
  )
}
