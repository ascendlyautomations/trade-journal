import {
  isTradetraxsStagingPreviewRuntime,
  TRADETRAXS_STAGING_SUPABASE_PROJECT_REF,
} from "./env/tradetraxsRuntimeIsolation.ts"

export const PRODUCTION_CANONICAL_HOST = "www.tradetraxs.com" as const

function hostWithoutPort(host: string): string {
  return host.toLowerCase().split(":")[0] ?? host.toLowerCase()
}

function isPrivateLanIpv4(hostWithoutPortValue: string): boolean {
  return /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[0-1])\.)\d/.test(
    hostWithoutPortValue
  )
}

export function isLocalDevelopmentHost(host: string): boolean {
  const lower = host.toLowerCase()
  const bare = hostWithoutPort(lower)
  return (
    lower.startsWith("localhost") ||
    lower.startsWith("127.0.0.1") ||
    lower.endsWith(".local") ||
    isPrivateLanIpv4(bare)
  )
}

export type PreservePreviewHostnameContext = {
  host: string
  vercelEnv?: string | undefined
  stagingRuntimeRefLock?: string | undefined
}

/**
 * When true, edge proxy must not 308 apex/preview hosts to production www.
 * Production deploys (VERCEL_ENV=production) on custom domains still canonicalize.
 */
export function shouldPreserveRequestHostname(
  ctx: PreservePreviewHostnameContext
): boolean {
  if (isLocalDevelopmentHost(ctx.host)) return true

  const vercelEnv = ctx.vercelEnv?.trim().toLowerCase()
  if (vercelEnv === "preview" || vercelEnv === "development") return true

  const locked =
    ctx.stagingRuntimeRefLock?.trim() ??
    process.env.NEXT_PUBLIC_TRADETRAXS_RUNTIME_SUPABASE_PROJECT_REF?.trim()
  if (locked === TRADETRAXS_STAGING_SUPABASE_PROJECT_REF) return true

  if (isTradetraxsStagingPreviewRuntime()) return true

  return false
}

export function shouldRedirectToProductionCanonicalHost(
  ctx: PreservePreviewHostnameContext
): boolean {
  if (shouldPreserveRequestHostname(ctx)) return false
  return hostWithoutPort(ctx.host) !== PRODUCTION_CANONICAL_HOST
}