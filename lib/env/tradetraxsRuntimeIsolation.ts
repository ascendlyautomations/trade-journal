/**
 * WP-000D — fail-closed Supabase project binding for modernization preview / staging runtimes.
 * Production deploys leave guard env vars unset (no behavior change).
 */

export const TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF =
  "fobudrkniacatvilbofw" as const

export const TRADETRAXS_STAGING_SUPABASE_PROJECT_REF =
  "vasclfbyzwlhngbiwiaq" as const

/** True on Vercel preview when branch env locks the web app to the staging Supabase project. */
export function isTradetraxsStagingPreviewRuntime(): boolean {
  const locked =
    process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF?.trim()
  return locked === TRADETRAXS_STAGING_SUPABASE_PROJECT_REF
}

export class TradetraxsSupabaseIsolationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "TradetraxsSupabaseIsolationError"
  }
}

export function extractSupabaseProjectRef(supabaseUrl: string): string | null {
  const trimmed = supabaseUrl.trim()
  const hostMatch = trimmed.match(/^https:\/\/([a-z0-9]{10,30})\.supabase\.co/i)
  if (hostMatch?.[1]) return hostMatch[1].toLowerCase()
  return null
}

function requiredSupabaseProjectRef(): string | null {
  const raw =
    process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF?.trim() ||
    process.env.TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF?.trim() ||
    ""
  return raw || null
}

/** Assert `NEXT_PUBLIC_SUPABASE_URL` matches required staging ref when guard env is set. */
export function assertTradetraxsSupabaseProjectAllowed(
  supabaseUrl: string | undefined
): void {
  if (!supabaseUrl?.trim()) return

  const liveRef = extractSupabaseProjectRef(supabaseUrl)
  if (!liveRef) return

  const required = requiredSupabaseProjectRef()
  if (required && liveRef !== required) {
    throw new TradetraxsSupabaseIsolationError(
      `Supabase URL ref "${liveRef}" does not match required ref "${required}"`
    )
  }

  if (
    process.env.TRADETRAXS_BLOCK_PRODUCTION_SUPABASE === "1" &&
    liveRef === TRADETRAXS_PRODUCTION_SUPABASE_PROJECT_REF
  ) {
    throw new TradetraxsSupabaseIsolationError(
      "Production Supabase project is blocked for this runtime"
    )
  }
}

export function validateTradetraxsRuntimeOnBoot(): void {
  assertTradetraxsSupabaseProjectAllowed(process.env.NEXT_PUBLIC_SUPABASE_URL)
}