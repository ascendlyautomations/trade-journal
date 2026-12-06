const TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF = "fobudrkniacatvilbofw"

export const WP000E_STAGING_PROJECT_REF = "vasclfbyzwlhngbiwiaq"

export function extractSupabaseRefFromUrl(url) {
  const match = String(url ?? "").match(/https:\/\/([a-z0-9]+)\.supabase\.co/i)
  return match?.[1]?.toLowerCase() ?? ""
}

export function assertWp000eStagingSupabaseUrl(url, label = "Supabase URL") {
  const ref = extractSupabaseRefFromUrl(url)
  if (!ref) {
    throw new Error(`${label}: invalid Supabase URL`)
  }
  if (ref === TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF) {
    throw new Error(`${label}: production project ref is forbidden`)
  }
  if (ref !== WP000E_STAGING_PROJECT_REF) {
    throw new Error(
      `${label}: expected staging ref ${WP000E_STAGING_PROJECT_REF}, got ${ref}`
    )
  }
  return ref
}

export function assertWp000eEnv() {
  if (
    process.env.TRADETRAXS_ENV !== "staging" &&
    process.env.LOADTEST_ENV !== "staging"
  ) {
    throw new Error("Set TRADETRAXS_ENV=staging before WP-000E mutations")
  }
  const dbUrl = process.env.TRADETRAXS_STAGING_DATABASE_URL
  if (!dbUrl) {
    throw new Error("TRADETRAXS_STAGING_DATABASE_URL is required")
  }
  if (dbUrl.includes(TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF)) {
    throw new Error("TRADETRAXS_STAGING_DATABASE_URL must not reference production")
  }
  if (!dbUrl.includes(WP000E_STAGING_PROJECT_REF)) {
    throw new Error(
      `TRADETRAXS_STAGING_DATABASE_URL must reference ${WP000E_STAGING_PROJECT_REF}`
    )
  }
  assertWp000eStagingSupabaseUrl(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "NEXT_PUBLIC_SUPABASE_URL"
  )
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY (staging) is required for seeding")
  }
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()) {
    throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY (staging) is required for auth verify")
  }
}