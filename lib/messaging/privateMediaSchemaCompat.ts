/**
 * Release B private-media columns on `messages` / `room_messages` exist only when
 * `NEXT_PUBLIC_TRADETRAXS_PRIVATE_DM_MEDIA=1`. Omit them from PostgREST payloads
 * and projections when the flag is off so production schemas keep working.
 */
import { isPrivateDmMediaEnabledClient } from "@/lib/messaging/privateMediaFlags"

export const PRIVATE_MEDIA_COLUMN_NAMES = [
  "private_media_bucket",
  "private_media_path",
] as const

export type PrivateMediaColumnName = (typeof PRIVATE_MEDIA_COLUMN_NAMES)[number]

/** PostgREST / Postgres select fragment (no trailing comma). */
export const PRIVATE_MEDIA_SELECT_FRAGMENT =
  PRIVATE_MEDIA_COLUMN_NAMES.join(", ")

export function privateMediaSchemaProjectionEnabled(): boolean {
  return isPrivateDmMediaEnabledClient()
}

/** Insert/update payload fields — empty object when Release B columns are absent. */
export function privateMediaInsertFields(
  bucket: string | null,
  path: string | null
):
  | { private_media_bucket: string | null; private_media_path: string | null }
  | Record<string, never> {
  if (!privateMediaSchemaProjectionEnabled()) {
    return {}
  }
  return {
    private_media_bucket: bucket,
    private_media_path: path,
  }
}

export function isPostgrestMissingColumnError(
  error: { code?: string; message?: string; details?: string } | null,
  column: string
): boolean {
  if (!error) return false
  const needle = column.trim().toLowerCase()
  if (!needle) return false
  const parts = [error.message, error.details]
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.toLowerCase())
  const haystack = parts.join(" ")
  if (!haystack.includes(needle)) return false
  if (error.code === "42703" || error.code === "PGRST204") return true
  return (
    haystack.includes("could not find") ||
    haystack.includes("does not exist") ||
    haystack.includes("schema cache")
  )
}

export function isPostgrestMissingPrivateMediaColumnError(error: {
  code?: string
  message?: string
  details?: string
} | null): boolean {
  return PRIVATE_MEDIA_COLUMN_NAMES.some((name) =>
    isPostgrestMissingColumnError(error, name)
  )
}