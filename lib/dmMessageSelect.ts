/**
 * Columns required for DM thread rendering (avoids select * on messages).
 *
 * Used for **direct (1:1) and group** conversations — both persist rows in
 * `public.messages` with the same PostgREST projection rules.
 */

import { isPrivateDmMediaEnabledClient } from "@/lib/messaging/privateMediaFlags"
import {
  isPostgrestMissingColumnError,
  isPostgrestMissingPrivateMediaColumnError,
  PRIVATE_MEDIA_SELECT_FRAGMENT,
} from "@/lib/messaging/privateMediaSchemaCompat"

const DM_MESSAGE_CORE_COLUMNS = [
  "id",
  "conversation_id",
  "sender_id",
  "content",
  "created_at",
  "seen_by",
  "type",
  "trade_id",
  "post_id",
  "profile_post_id",
  "achievement_post_id",
  "reel_id",
  "parent_message_id",
  "deleted_for_everyone",
  "image_url",
  "audio_url",
  "audio_duration_ms",
  "is_system",
] as const

const PROFILE_EMBED = `
  profiles!sender_id (
    username,
    avatar_url
  )
`

const MESSAGE_REACTIONS_EMBED = `
  message_reactions (
    id,
    message_id,
    user_id,
    reaction,
    created_at
  )
`

export function buildDmMessageCoreSelect(options?: {
  includeSenderAnonymized?: boolean
  includePrivateMedia?: boolean
}): string {
  const includeSenderAnonymized = options?.includeSenderAnonymized ?? true
  const includePrivateMedia =
    options?.includePrivateMedia ?? isPrivateDmMediaEnabledClient()

  const cols: string[] = []
  for (const column of DM_MESSAGE_CORE_COLUMNS) {
    cols.push(column)
    if (column === "sender_id" && includeSenderAnonymized) {
      cols.push("sender_anonymized")
    }
    if (column === "audio_duration_ms" && includePrivateMedia) {
      cols.push(...PRIVATE_MEDIA_SELECT_FRAGMENT.split(", "))
    }
  }
  return cols.join(", ")
}

export function buildDmMessageSelect(options?: {
  includeSenderAnonymized?: boolean
  includePrivateMedia?: boolean
}): string {
  const core = buildDmMessageCoreSelect(options)
  return `
  ${core},
  ${PROFILE_EMBED},
  ${MESSAGE_REACTIONS_EMBED}
`.trim()
}

/** Includes sender_anonymized when the account-deletion migration is applied. */
export const DM_MESSAGE_CORE_SELECT = buildDmMessageCoreSelect({
  includeSenderAnonymized: true,
})

/** Fallback when `sender_anonymized` is not yet migrated. */
export const DM_MESSAGE_CORE_SELECT_FALLBACK = buildDmMessageCoreSelect({
  includeSenderAnonymized: false,
})

export const DM_MESSAGE_SELECT = buildDmMessageSelect({
  includeSenderAnonymized: true,
})

export const DM_MESSAGE_SELECT_FALLBACK = buildDmMessageSelect({
  includeSenderAnonymized: false,
})

function isMissingSenderAnonymizedColumn(error: {
  code?: string
  message?: string
} | null): boolean {
  return isPostgrestMissingColumnError(error, "sender_anonymized")
}

/** Runtime-validated DM row shape for dynamic select strings (see DM_MESSAGE_SELECT). */
export type DmMessageProjectedRow = Record<string, unknown> & {
  id: string
  created_at: string
}

type DmMessageSelectOptions = {
  includeSenderAnonymized: boolean
  includePrivateMedia: boolean
}

function dmMessageSelectAttempts(): DmMessageSelectOptions[] {
  const flagPrivate = isPrivateDmMediaEnabledClient()
  const attempts: DmMessageSelectOptions[] = [
    { includeSenderAnonymized: true, includePrivateMedia: flagPrivate },
    { includeSenderAnonymized: true, includePrivateMedia: false },
    { includeSenderAnonymized: false, includePrivateMedia: flagPrivate },
    { includeSenderAnonymized: false, includePrivateMedia: false },
  ]
  const seen = new Set<string>()
  return attempts.filter((a) => {
    const key = `${a.includeSenderAnonymized}:${a.includePrivateMedia}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

function isOptionalDmSchemaColumnError(error: unknown): boolean {
  const err = error as { code?: string; message?: string; details?: string } | null
  if (!err) return false
  if (isMissingSenderAnonymizedColumn(err)) return true
  return isPostgrestMissingPrivateMediaColumnError(err)
}

/** Select DM/group messages, falling back when optional schema columns are absent. */
export async function queryDmMessages<T extends { data: unknown; error: unknown }>(
  run: (select: string) => PromiseLike<T>
): Promise<T> {
  const attempts = dmMessageSelectAttempts()
  let last: T | null = null

  for (const options of attempts) {
    const select = buildDmMessageSelect(options)
    const result = await run(select)
    if (!result.error) return result
    last = result
    if (!isOptionalDmSchemaColumnError(result.error)) {
      return result
    }
  }

  return last ?? (await run(buildDmMessageSelect({ includeSenderAnonymized: false, includePrivateMedia: false })))
}