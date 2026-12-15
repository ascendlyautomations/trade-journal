"use client"

import DmMessageMedia from "@/app/components/messages/DmMessageMedia"
import type { MessageMediaRow } from "@/lib/messaging/privateMediaResolver"

type RoomMessageMediaProps = {
  message: MessageMediaRow & {
    id: string
    audio_duration_ms?: number | null
    type?: string | null
  }
  roomId: string
  viewerUserId: string | undefined
  isMe: boolean
  isVoice: boolean
  onImageClick: (url: string) => void
}

/** Room chat uses the same resolver; scope is roomId for private `room-attachments`. */
export default function RoomMessageMedia(props: RoomMessageMediaProps) {
  return (
    <DmMessageMedia
      message={props.message}
      roomId={props.roomId}
      viewerUserId={props.viewerUserId}
      isMe={props.isMe}
      isVoice={props.isVoice}
      nativeIos={false}
      onImageClick={props.onImageClick}
    />
  )
}