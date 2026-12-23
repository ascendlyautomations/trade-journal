"use client"

import { useEffect, useRef, useState } from "react"
import ConfirmModal from "@/app/components/ui/ConfirmModal"
import Modal from "@/app/components/ui/Modal"
import StoryEditorPanel from "@/app/components/create/StoryEditorPanel"
import StoryCreateWorkspace from "@/app/components/create/StoryCreateWorkspace"
import type { StoryBarProfile } from "./FeedStoriesBar"
import type { StoryPublishPayload } from "@/lib/storyEditor/prepareStoryForPublish"
import { prepareStoryForPublish } from "@/lib/storyEditor/prepareStoryForPublish"
import { storyEditorHasUnsavedDraft } from "@/lib/storyEditor/storyEditorDirty"
import { useStoryEditorState } from "@/lib/storyEditor/useStoryEditorState"

type StoryComposeModalProps = {
  open: boolean
  posting: boolean
  profile: StoryBarProfile | null
  storyFile: File | null
  previewUrl: string | null
  onClose: () => void
  onPost: (payload: StoryPublishPayload) => void
  onReplaceImage: (file: File) => void
}

export default function StoryComposeModal({
  open,
  posting,
  profile,
  storyFile,
  previewUrl,
  onClose,
  onPost,
  onReplaceImage,
}: StoryComposeModalProps) {
  const replaceInputRef = useRef<HTMLInputElement>(null)
  const editor = useStoryEditorState()
  const { resetCanvas, canvas } = editor
  const [showEditorIntro, setShowEditorIntro] = useState(false)
  const [discardConfirmOpen, setDiscardConfirmOpen] = useState(false)
  const [publishing, setPublishing] = useState(false)

  useEffect(() => {
    if (open && storyFile) {
      resetCanvas()
      setShowEditorIntro(true)
    }
  }, [open, storyFile, resetCanvas])

  if (!profile || !previewUrl || !storyFile) return null

  function requestClose() {
    if (posting || publishing) return
    if (storyEditorHasUnsavedDraft(canvas)) {
      setDiscardConfirmOpen(true)
      return
    }
    onClose()
  }

  return (
    <>
      <Modal
        open={open}
        onClose={requestClose}
        title="Create Story"
        size="lg"
        panelClassName="tt-pres-overlay-panel max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:top-[var(--app-header-offset,0px)] max-lg:max-h-none max-lg:max-w-none max-lg:rounded-none max-lg:border-0 max-lg:p-3 max-lg:pb-[max(0.75rem,var(--safe-area-bottom))] max-w-4xl border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 text-[color:var(--tt-text)] sm:p-6"
        footer={null}
      >
        <StoryCreateWorkspace
          subtitle="Frame your media, add text, then share."
          headerActions={
            <>
              <button
                type="button"
                disabled={posting || publishing}
                onClick={requestClose}
                className="tt-story-create-secondary-btn"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={posting || publishing}
                onClick={() => {
                  if (publishing) return
                  void (async () => {
                    setPublishing(true)
                    try {
                      const payload = await prepareStoryForPublish(
                        storyFile,
                        editor.canvas,
                        editor.canvasSize
                      )
                      onPost(payload)
                    } finally {
                      setPublishing(false)
                    }
                  })()
                }}
                className="tt-story-create-primary-btn"
              >
                Share Story
              </button>
            </>
          }
          editor={
            <StoryEditorPanel
              storyFile={storyFile}
              imageUrl={previewUrl}
              editor={editor}
              profile={profile}
              layout="page"
              showEditorIntro={showEditorIntro}
              onDismissEditorIntro={() => setShowEditorIntro(false)}
            />
          }
          sidePanel={
            <div className="space-y-3 text-sm text-[color:var(--tt-text-muted)]">
              <p className="font-medium text-[color:var(--tt-text)]">
                Tips
              </p>
              <ul className="list-disc space-y-1 pl-4 text-xs leading-relaxed">
                <li>Drag to reposition photo or video inside the frame.</li>
                <li>Photo stories bake text into the image; video overlays stay editable in the viewer.</li>
                <li>Videos can be up to 10 seconds.</li>
              </ul>
              <button
                type="button"
                disabled={posting || publishing}
                onClick={() => replaceInputRef.current?.click()}
                className="tt-story-create-secondary-btn w-full"
              >
                Change media
              </button>
            </div>
          }
        />

        <input
          ref={replaceInputRef}
          type="file"
          accept="image/*,video/mp4,video/quicktime,.mp4,.mov"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ""
            if (file) onReplaceImage(file)
          }}
        />
      </Modal>

      <ConfirmModal
        open={discardConfirmOpen}
        title="Discard story?"
        description="Your edits will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        destructive
        onCancel={() => setDiscardConfirmOpen(false)}
        onConfirm={() => {
          setDiscardConfirmOpen(false)
          onClose()
        }}
      />
    </>
  )
}