import { stagingExternalIntegrationsDisabled } from "@/lib/env/stagingExternalIntegrations.ts"
import { readStagingSafeIntegrationEnv } from "@/lib/env/stagingIntegrationEnv.ts"

export type TradovateApiEnvironment = "demo" | "live"

/** Keep in sync with `TRADOVATE_OAUTH_REDIRECT_URI` in tradovateOAuthCallback.ts (avoid @/ imports here for node tests). */
const DEFAULT_OAUTH_REDIRECT_URI =
  "https://www.tradetraxs.com/api/integrations/tradovate/callback" as const

/** Browser OAuth login — same host for demo and live apps per Tradovate's official example. */
const DEFAULT_AUTHORIZE_URL = "https://trader.tradovate.com/oauth"

const TOKEN_URL_BY_ENV: Record<TradovateApiEnvironment, string> = {
  demo: "https://demo.tradovateapi.com/v1/auth/oauthtoken",
  live: "https://live.tradovateapi.com/v1/auth/oauthtoken",
}

const ME_URL_BY_ENV: Record<TradovateApiEnvironment, string> = {
  demo: "https://demo.tradovateapi.com/v1/auth/me",
  live: "https://live.tradovateapi.com/v1/auth/me",
}

/** Official REST API base (Account List: GET /v1/account/list). */
export const TRADOVATE_REST_BASE_BY_ENV: Record<TradovateApiEnvironment, string> = {
  demo: "https://demo.tradovateapi.com",
  live: "https://live.tradovateapi.com",
}

/** Official user WebSocket (not market data): wss://{demo|live}.tradovateapi.com/v1/websocket */
export const TRADOVATE_WEBSOCKET_URL_BY_ENV: Record<TradovateApiEnvironment, string> = {
  demo: "wss://demo.tradovateapi.com/v1/websocket",
  live: "wss://live.tradovateapi.com/v1/websocket",
}

export function getTradovateWebSocketUrl(
  apiEnvironment: TradovateApiEnvironment
): string {
  const override = process.env.TRADOVATE_WEBSOCKET_URL?.trim()
  if (override) return override
  return TRADOVATE_WEBSOCKET_URL_BY_ENV[apiEnvironment]
}

export function getTradovateRestBaseUrl(apiEnvironment: TradovateApiEnvironment): string {
  // Always honor the connection's demo/live environment. A global REST override
  // previously ignored api_environment and could send demo OAuth tokens to live
  // (or vice versa), producing 401s mid-sync after fill/list had already worked
  // against the matching host via cached routing luck.
  return TRADOVATE_REST_BASE_BY_ENV[apiEnvironment]
}

export function readServerDefaultTradovateApiEnvironment(): TradovateApiEnvironment {
  const raw = readStagingSafeIntegrationEnv("TRADOVATE_API_ENV")?.toLowerCase()
  if (raw === "live") return "live"
  return "demo"
}

/**
 * OAuth connect default when the client does not pass apiEnvironment.
 * Intentionally NOT tied to TRADOVATE_API_ENV (worker/sync misc), which must not
 * silently pick live vs demo for user OAuth token exchange.
 */
export function readTradovateOAuthConnectDefaultEnvironment(): TradovateApiEnvironment {
  const raw = process.env.TRADOVATE_OAUTH_DEFAULT_ENV?.trim().toLowerCase()
  if (raw === "live" || raw === "demo") return raw
  return "demo"
}

export function getTradovateOAuthConfigForEnvironment(
  apiEnvironment: TradovateApiEnvironment
) {
  if (stagingExternalIntegrationsDisabled()) {
    throw new Error("tradovate_oauth_disabled_staging_runtime")
  }
  const clientId = readStagingSafeIntegrationEnv("TRADOVATE_CLIENT_ID")
  const clientSecret = readStagingSafeIntegrationEnv("TRADOVATE_CLIENT_SECRET")
  const redirectUri =
    readStagingSafeIntegrationEnv("TRADOVATE_OAUTH_REDIRECT_URI") ||
    DEFAULT_OAUTH_REDIRECT_URI

  if (!clientId || !clientSecret) {
    throw new Error("tradovate_oauth_config_missing")
  }

  // Demo vs live affects REST token/me hosts only; authorization stays on trader.tradovate.com unless overridden.
  const authorizeUrl =
    process.env.TRADOVATE_OAUTH_AUTHORIZE_URL?.trim() || DEFAULT_AUTHORIZE_URL
  const tokenUrl =
    process.env.TRADOVATE_OAUTH_TOKEN_URL?.trim() ||
    TOKEN_URL_BY_ENV[apiEnvironment]
  const meUrl =
    process.env.TRADOVATE_OAUTH_ME_URL?.trim() || ME_URL_BY_ENV[apiEnvironment]
  const websocketUrl = getTradovateWebSocketUrl(apiEnvironment)

  return {
    clientId,
    clientSecret,
    redirectUri,
    authorizeUrl,
    tokenUrl,
    meUrl,
    websocketUrl,
    apiEnvironment,
  }
}

export function getTradovateOAuthConfig() {
  return getTradovateOAuthConfigForEnvironment(readServerDefaultTradovateApiEnvironment())
}

export function buildTradovateAuthorizationUrl(params: {
  state: string
}): string {
  const config = getTradovateOAuthConfig()
  const url = new URL(config.authorizeUrl)
  url.searchParams.set("response_type", "code")
  url.searchParams.set("client_id", config.clientId)
  url.searchParams.set("redirect_uri", config.redirectUri)
  url.searchParams.set("state", params.state)
  return url.toString()
}
