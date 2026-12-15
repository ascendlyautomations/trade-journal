import type { PrivateDmBucket } from "@/lib/messaging/privateMediaFlags"

function newFileId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID()
  }
  return `tmp-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export function buildPrivateMediaObjectPath(
  scopeId: string,
  ownerUserId: string,
  extension: string
): string {
  const ext = extension.replace(/^\./, "") || "bin"
  const fileId = newFileId()
  return `${scopeId}/${ownerUserId}/${fileId}/media.${ext}`
}

export function parsePrivateMediaObjectPath(path: string): {
  scopeId: string
  ownerUserId: string
  fileName: string
} | null {
  const parts = path.split("/").filter(Boolean)
  if (parts.length !== 4) return null
  return {
    scopeId: parts[0]!,
    ownerUserId: parts[1]!,
    fileName: `${parts[2]}/${parts[3]}`,
  }
}

export function dmImageBucket(): PrivateDmBucket {
  return "dm-attachments"
}

export function dmAudioBucket(): PrivateDmBucket {
  return "dm-audio"
}

export function roomAttachmentBucket(): PrivateDmBucket {
  return "room-attachments"
}