/** Private DM / room media (B1). Disabled by default — enable only on staging with explicit env. */

export const PRIVATE_MEDIA_SIGNED_URL_TTL_SEC = 900

export const PRIVATE_DM_BUCKETS = [
  "dm-attachments",
  "dm-audio",
  "room-attachments",
] as const

export type PrivateDmBucket = (typeof PRIVATE_DM_BUCKETS)[number]

export function isPrivateDmBucket(bucket: string): bucket is PrivateDmBucket {
  return (PRIVATE_DM_BUCKETS as readonly string[]).includes(bucket)
}

/** Browser: static env access for Next.js client bundles. */
export function isPrivateDmMediaEnabledClient(): boolean {
  return process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA === "1"
}

/** Server routes: gates **new private uploads** only (sign/read uses RLS + registry). */
export function isPrivateDmMediaUploadEnabledServer(): boolean {
  return process.env.TRADETRAXS_PRIVATE_DM_MEDIA === "1"
}

/** Private room attachments (same upload flag; only for `is_private` rooms). */
export function shouldUsePrivateRoomAttachments(
  room: { is_private?: boolean | null } | null | undefined
): boolean {
  return isPrivateDmMediaEnabledClient() && Boolean(room?.is_private)
}

/** Membership-authorized Realtime typing (Broadcast/Presence RLS on `realtime.messages`). */
export function isPrivateTypingRealtimeEnabledClient(): boolean {
  return process.env.NEXT_PUBLIC_TRADETRAXS_PRIVATE_TYPING_REALTIME === "1"
}