import {
  extractSupabaseProjectRef,
  TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
} from "./env/tradetraxsRuntimeIsolation.ts"

/** Production showcase auth user (`tradetraxsdemo@gmail.com`) — keep in sync with guest-session edge function. */
export const SHOWCASE_USER_ID = "3daf15b8-2f5d-48c8-ac98-75bca6c878f4"

/** Explore-as-guest / marketing previews — production showcase profile fields. */
export const SHOWCASE_USERNAME = "tradetraxs_demo" as const

const SHOWCASE_AVATAR_OBJECT_PATH = `avatars/${SHOWCASE_USER_ID}/opt/1791168141251.jpg`

/**
 * Public showcase avatar on the configured Supabase project (never hardcodes production host).
 * Returns null when runtime ref lock disagrees with NEXT_PUBLIC_SUPABASE_URL or URL is unset.
 */
export function resolveShowcaseAvatarUrl(): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "")
  if (!base) return null

  const projectRef = extractSupabaseProjectRef(base)
  const lockedRef =
    process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF?.trim()
  if (lockedRef && projectRef !== lockedRef) return null

  if (
    lockedRef === TRADETRAXS_STAGING_SUPABASE_PROJECT_REF &&
    projectRef !== TRADETRAXS_STAGING_SUPABASE_PROJECT_REF
  ) {
    return null
  }

  return `${base}/storage/v1/object/public/${SHOWCASE_AVATAR_OBJECT_PATH}`
}

export function isShowcaseUserId(userId: string | null | undefined): boolean {
  return userId != null && userId.trim().toLowerCase() === SHOWCASE_USER_ID
}

export function showcaseProfilePath(): string {
  return `/profile/${SHOWCASE_USER_ID}`
}