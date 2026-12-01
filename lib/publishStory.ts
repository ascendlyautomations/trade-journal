import type { SupabaseClient } from "@supabase/supabase-js"
import { toUserFacingErrorMessage } from "@/lib/userFacingError"
import { uploadToSupabaseStorageWithProgress } from "@/lib/supabaseStorageUploadWithProgress"
import {
  createMonotonicReporter,
  mapUploadBytesToPercent,
} from "@/lib/uploadProgress/reportProgress"
import type { UploadProgressOptions } from "@/lib/uploadProgress/types"
import { validateStorySourceFile } from "@/lib/storyComposeHelpers"
import { isStoryVideoFile } from "@/lib/storyEditor/storyMediaKind"
import type { PersistedStoryTextOverlay } from "@/lib/storyEditor/storyOverlayPersistence"
import { IMMUTABLE_MEDIA_CACHE_CONTROL } from "@/lib/storageCacheControl"
import { prepareImageForUpload } from "@/lib/imagePreparation"
import { optimizedStorageObjectPath } from "@/lib/storageOptimizedMedia"

export type PublishStoryOptions = UploadProgressOptions & {
  textOverlays?: PersistedStoryTextOverlay[]
}

export async function publishStory(
  supabase: SupabaseClient,
  userId: string,
  file: File,
  options?: PublishStoryOptions
): Promise<{ ok: true } | { ok: false; message: string }> {
  const report = createMonotonicReporter(options?.onProgress)

  if (!userId || !file) {
    return { ok: false, message: "Missing story media" }
  }

  report({ percent: 8, stage: "Preparing story…" })

  const validationError = validateStorySourceFile(file)
  if (validationError) {
    return { ok: false, message: validationError }
  }

  const isVideo = isStoryVideoFile(file)
  let uploadFile: File = file

  if (!isVideo) {
    try {
      uploadFile = await prepareImageForUpload("story", file)
    } catch (error) {
      return {
        ok: false,
        message:
          error instanceof Error ? error.message : "Couldn't prepare that story image.",
      }
    }
  }

  const fileName = optimizedStorageObjectPath(
    userId,
    isVideo ? "mp4" : "jpg"
  )

  report({ percent: 15, stage: "Uploading media…" })

  if (options?.onProgress) {
    const { error: uploadError } = await uploadToSupabaseStorageWithProgress(
      supabase,
      {
        bucket: "stories",
        path: fileName,
        file: uploadFile,
        upsert: true,
        cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
        contentType: isVideo
          ? uploadFile.type || "video/mp4"
          : uploadFile.type || "image/jpeg",
        onProgress: (loaded, total) => {
          report({
            percent: mapUploadBytesToPercent(loaded, total, {
              start: 18,
              end: 78,
            }),
            stage: "Uploading media…",
          })
        },
      }
    )
    if (uploadError) {
      console.error("[publishStory] upload failed", uploadError)
      return {
        ok: false,
        message: toUserFacingErrorMessage(
          typeof uploadError === "string" ? uploadError : { message: uploadError }
        ),
      }
    }
  } else {
    const { error: uploadError } = await supabase.storage
      .from("stories")
      .upload(fileName, uploadFile, {
        upsert: true,
        cacheControl: IMMUTABLE_MEDIA_CACHE_CONTROL,
        contentType: isVideo
          ? uploadFile.type || "video/mp4"
          : uploadFile.type || "image/jpeg",
      })

    if (uploadError) {
      console.error("[publishStory] upload failed", uploadError)
      return { ok: false, message: toUserFacingErrorMessage(uploadError) }
    }
  }

  report({ percent: 85, stage: "Publishing story…" })

  const overlays = options?.textOverlays?.filter(
    (row) => row.text.trim().length > 0
  )

  const insertRow =
    overlays && overlays.length > 0
      ? {
          user_id: userId,
          image_url: fileName,
          storage_path: fileName,
          text_overlays: overlays,
        }
      : {
          user_id: userId,
          image_url: fileName,
          storage_path: fileName,
        }

  const { error: insertError } = await supabase.from("stories").insert(insertRow)

  if (insertError) {
    console.error("[publishStory] insert failed", insertError)
    return { ok: false, message: toUserFacingErrorMessage(insertError) }
  }

  report({ percent: 95, stage: "Finishing…" })
  return { ok: true }
}