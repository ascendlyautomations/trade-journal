import { stagingExternalIntegrationsDisabled } from "./stagingExternalIntegrations.ts"

/** Vercel branch override placeholder — never a real credential. */
export const TRADETRAXS_STAGING_NEUTRALIZED = "TRADETRAXS_STAGING_NEUTRALIZED"

const INTEGRATION_ENV_NAMES = new Set([
  "STRIPE_SECRET_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_TRIAL_DAYS",
  "STRIPE_PRICE_ID_MONTHLY",
  "STRIPE_PRICE_ID_YEARLY",
  "STRIPE_PRICE_ID_SIX_MONTH",
  "STRIPE_PRICE_ID_TEST",
  "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY",
  "OPENAI_API_KEY",
  "OPENAI_MODEL",
  "RESEND_API_KEY",
  "CRON_SECRET",
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "LIVEKIT_OUTBOX_WEBHOOK_SECRET",
  "LIVEKIT_MAX_PARTICIPANTS",
  "LIVEKIT_TOKEN_TTL_SECONDS",
  "APNS_PRIVATE_KEY",
  "APNS_KEY_ID",
  "APNS_TEAM_ID",
  "APNS_BUNDLE_ID",
  "APNS_PRODUCTION",
  "TRADOVATE_CLIENT_ID",
  "TRADOVATE_CLIENT_SECRET",
  "TRADOVATE_OAUTH_REDIRECT_URI",
  "TRADOVATE_API_ENV",
  "TRADOVATE_HISTORICAL_PROBE",
  "TRADOVATE_ACQUISITION_TRACE",
  "RITHMIC_API_USER",
  "RITHMIC_API_PASSWORD",
  "RITHMIC_API_ENV",
  "RITHMIC_PHASE1_API_ENABLED",
  "RITHMIC_USER_CONNECT_ENABLED",
  "INTEGRATION_CREDENTIALS_ENCRYPTION_KEY",
  "APPLE_SIGN_IN_PRIVATE_KEY",
  "APPLE_SIGN_IN_KEY_ID",
  "APPLE_APP_STORE_PRIVATE_KEY",
  "APPLE_APP_STORE_KEY_ID",
  "APPLE_APP_STORE_ISSUER_ID",
  "APPLE_APP_APPLE_ID",
  "APPLE_BUNDLE_ID",
  "APPLE_VENDOR_NUMBER",
  "NEXT_PUBLIC_SENTRY_DSN",
  "SENTRY_DSN",
])

export function isIntegrationEnvName(name: string): boolean {
  return INTEGRATION_ENV_NAMES.has(name)
}

export function isNeutralizedIntegrationEnvValue(
  value: string | undefined | null
): boolean {
  if (value == null) return true
  const v = value.trim()
  if (!v) return true
  if (v === TRADETRAXS_STAGING_NEUTRALIZED) return true
  if (v === "0" && process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS === "disabled") {
    return true
  }
  return false
}

/**
 * When staging integrations are disabled, integration env reads return undefined
 * even if Vercel inherited production Preview values.
 */
export function readStagingSafeIntegrationEnv(
  name: string
): string | undefined {
  if (!isIntegrationEnvName(name)) {
    const raw = process.env[name]?.trim()
    return raw || undefined
  }
  if (stagingExternalIntegrationsDisabled()) {
    return undefined
  }
  const raw = process.env[name]?.trim()
  if (isNeutralizedIntegrationEnvValue(raw)) return undefined
  return raw || undefined
}

export function listBlockedIntegrationEnvNames(): string[] {
  return [...INTEGRATION_ENV_NAMES].sort()
}