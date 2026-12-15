"use client"

import { useEffect, useState } from "react"

import type { SupabaseClient } from "@supabase/supabase-js"

import {
  getPrivateMediaViewerGeneration,
  readPrivateMediaSignedCache,
} from "@/lib/messaging/privateMediaSignedCache"
import {
  messageHasPrivateAudio,
  messageHasPrivateImage,
  messageUsesPrivateMedia,
  resolveMessageAudioSrc,
  resolveMessageImageSrc,
  type MessageMediaRow,
} from "@/lib/messaging/privateMediaResolver"

export type ResolvedPrivateMediaState = {
  imageSrc: string | null
  audioSrc: string | null
  loading: boolean
  error: boolean
}

export function useResolvedPrivateMedia(
  supabase: SupabaseClient,
  message: MessageMediaRow & { id?: string },
  viewerUserId: string | undefined,
  scope: { conversationId?: string | null; roomId?: string | null },
  legacyImage: (url: string | null | undefined) => string | null,
  legacyAudio: (url: string | null | undefined) => string | null
): ResolvedPrivateMediaState {
  const [imageSrc, setImageSrc] = useState<string | null>(null)
  const [audioSrc, setAudioSrc] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)

  const privateImage = messageHasPrivateImage(message)
  const privateAudio = messageHasPrivateAudio(message)
  const publicImage = !messageUsesPrivateMedia(message) ? legacyImage(message.image_url) : null
  const publicAudio = !messageUsesPrivateMedia(message) ? legacyAudio(message.audio_url) : null

  useEffect(() => {
    if (!viewerUserId) {
      setImageSrc(null)
      setAudioSrc(null)
      setLoading(false)
      setError(false)
      return
    }

    const generation = getPrivateMediaViewerGeneration()

    if (!privateImage && !privateAudio) {
      setImageSrc(publicImage)
      setAudioSrc(publicAudio)
      setLoading(false)
      setError(false)
      return
    }

    const bucket = message.private_media_bucket?.trim()
    const path = message.private_media_path?.trim()
    if (bucket && path) {
      const warm = readPrivateMediaSignedCache(bucket, path, viewerUserId, generation)
      if (warm && privateImage) setImageSrc(warm)
      if (warm && privateAudio && !privateImage) setAudioSrc(warm)
    }

    let cancelled = false
    setLoading(true)
    setError(false)

    void (async () => {
      try {
        const [img, aud] = await Promise.all([
          privateImage
            ? resolveMessageImageSrc(
                supabase,
                message,
                viewerUserId,
                legacyImage,
                scope,
                generation
              )
            : Promise.resolve(publicImage),
          privateAudio
            ? resolveMessageAudioSrc(
                supabase,
                message,
                viewerUserId,
                legacyAudio,
                scope,
                generation
              )
            : Promise.resolve(publicAudio),
        ])
        if (cancelled || generation !== getPrivateMediaViewerGeneration()) return
        setImageSrc(img)
        setAudioSrc(aud)
        setError(
          (privateImage && !img) || (privateAudio && !aud)
        )
      } catch {
        if (!cancelled && generation === getPrivateMediaViewerGeneration()) {
          setError(true)
        }
      } finally {
        if (!cancelled && generation === getPrivateMediaViewerGeneration()) {
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [
    supabase,
    viewerUserId,
    message.private_media_bucket,
    message.private_media_path,
    message.image_url,
    message.audio_url,
    privateImage,
    privateAudio,
    scope.conversationId,
    scope.roomId,
    publicImage,
    publicAudio,
    message,
    legacyImage,
    legacyAudio,
  ])

  return {
    imageSrc: privateImage ? imageSrc : publicImage,
    audioSrc: privateAudio ? audioSrc : publicAudio,
    loading: privateImage || privateAudio ? loading : false,
    error,
  }
}