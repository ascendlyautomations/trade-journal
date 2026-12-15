"use client"

import StorageImage from "@/app/components/ui/StorageImage"
import VoiceMessageBubble from "@/app/components/messages/VoiceMessageBubble"
import { dmVoiceBubbleShellClass } from "@/lib/messagesV2Ui"
import { useResolvedPrivateMedia } from "@/lib/messaging/useResolvedPrivateMedia"
import {
  messageHasPrivateAudio,
  messageHasPrivateImage,
  messageUsesPrivateMedia,
  type MessageMediaRow,
} from "@/lib/messaging/privateMediaResolver"
import { supabase } from "@/lib/supabaseClient"
import { buildVoicePublicUrl } from "@/lib/voiceMessage"

type DmMessageMediaProps = {
  message: MessageMediaRow & {
    id: string
    audio_duration_ms?: number | null
    type?: string | null
  }
  conversationId?: string
  roomId?: string
  viewerUserId: string | undefined
  isMe: boolean
  isVoice: boolean
  nativeIos: boolean
  onImageClick: (url: string) => void
  onLayoutBump?: () => void
}

function legacyDmImageSrc(url: string | null | undefined): string | null {
  const raw = url != null ? String(url).trim() : ""
  if (!raw) return null
  if (raw.startsWith("http")) return raw
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL
  if (!base) return null
  return `${base}/storage/v1/object/public/screenshots/${raw}`
}

function legacyDmAudioSrc(url: string | null | undefined): string | null {
  const raw = url != null ? String(url).trim() : ""
  if (!raw) return null
  if (raw.startsWith("http")) return raw
  if (raw.includes("/")) return buildVoicePublicUrl(raw)
  return raw
}

export default function DmMessageMedia({
  message,
  conversationId,
  roomId,
  viewerUserId,
  isMe,
  isVoice,
  nativeIos,
  onImageClick,
  onLayoutBump,
}: DmMessageMediaProps) {
  const { imageSrc, audioSrc, loading, error } = useResolvedPrivateMedia(
    supabase,
    message,
    viewerUserId,
    { conversationId: conversationId ?? null, roomId: roomId ?? null },
    legacyDmImageSrc,
    legacyDmAudioSrc
  )

  if (isVoice) {
    const hasPrivateVoice = messageHasPrivateAudio(message)
    const showVoice = audioSrc || (!hasPrivateVoice && message.audio_url)
    if (showVoice && audioSrc) {
      return (
        <VoiceMessageBubble
          messageId={String(message.id)}
          audioUrl={audioSrc}
          durationMs={message.audio_duration_ms}
          isOutgoing={isMe}
          messagesV2={!nativeIos}
        />
      )
    }
    if (!showVoice && (loading || message.audio_url == null)) {
      return (
        <div
          className={`inline-flex min-w-[180px] items-center gap-2 rounded-xl px-3 py-2 text-xs opacity-80 ${dmVoiceBubbleShellClass(isMe, nativeIos)}`}
        >
          {error ? "Voice unavailable" : "Sending voice message…"}
        </div>
      )
    }
    if (message.audio_url) {
      return (
        <VoiceMessageBubble
          messageId={String(message.id)}
          audioUrl={legacyDmAudioSrc(message.audio_url)!}
          durationMs={message.audio_duration_ms}
          isOutgoing={isMe}
          messagesV2={!nativeIos}
        />
      )
    }
    return null
  }

  const hasImage =
    messageHasPrivateImage(message) ? Boolean(imageSrc) : Boolean(message.image_url)
  if (messageHasPrivateImage(message)) {
    if (loading && !imageSrc) {
      return (
        <div className="text-xs opacity-70">Loading attachment…</div>
      )
    }
    if (error || !imageSrc) {
      return <div className="text-xs opacity-70">Attachment unavailable</div>
    }
  }

  if (!hasImage || !imageSrc) return null

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation()
        onImageClick(imageSrc)
      }}
      className="tt-mobile-web-message-media block max-w-full cursor-zoom-in"
      aria-label="View image full screen"
    >
      <StorageImage
        src={imageSrc}
        originalSrc={imageSrc}
        preset="message-preview"
        fallbackToOriginal={false}
        className="max-h-64 max-w-full rounded-lg object-contain"
        alt=""
        onLoad={onLayoutBump}
        onError={onLayoutBump}
      />
    </button>
  )
}