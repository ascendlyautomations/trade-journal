/** Shared onboarding gate — single source of truth for global app access. */

import { isAdminAppPath } from "./adminPath.ts"

export function profileNeedsUsername(
  username: string | null | undefined
): boolean {
  return username == null || String(username).trim() === ""
}

function profileFieldMissing(value: string | null | undefined): boolean {
  return value == null || String(value).trim() === ""
}

export type ProfileOnboardingGateFields = {
  username?: string | null
  onboarding_completed?: boolean | null
  trader_type?: string | null
  trading_style?: string | null
  started_trading?: string | null
}

/**
 * True when the user must complete global onboarding before app access.
 *
 * Existing users with `onboarding_completed === true` are never gated again,
 * even if optional profile fields are empty.
 */
export function profileNeedsOnboarding(
  profile: ProfileOnboardingGateFields
): boolean {
  const onboardingCompleted = profile.onboarding_completed === true
  if (onboardingCompleted) return false

  return (
    profileNeedsUsername(profile.username) ||
    profileFieldMissing(profile.trader_type) ||
    profileFieldMissing(profile.trading_style) ||
    profileFieldMissing(profile.started_trading) ||
    !onboardingCompleted
  )
}

/** Marketing routes reachable while onboarding is still required (exact paths only). */
export const ONBOARDING_ALLOWED_EXACT_PATHS = [] as const

/** Routes reachable while onboarding is still required. */
export const ONBOARDING_ALLOWED_PATH_PREFIXES = [
  "/onboarding",
  "/choose-plan",
  "/early-access",
  "/login",
  "/reset-password",
  "/creator",
  "/privacy",
  "/terms",
  "/refund-policy",
] as const

export function isAllowedPathDuringOnboarding(pathname: string): boolean {
  if (isAdminAppPath(pathname)) return true
  if (
    ONBOARDING_ALLOWED_EXACT_PATHS.includes(
      pathname as (typeof ONBOARDING_ALLOWED_EXACT_PATHS)[number]
    )
  ) {
    return true
  }
  return ONBOARDING_ALLOWED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}
