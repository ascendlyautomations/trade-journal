import { stagingExternalIntegrationsDisabled } from "@/lib/env/stagingExternalIntegrations.ts"
import { readStagingSafeIntegrationEnv } from "@/lib/env/stagingIntegrationEnv.ts"

export type LiveKitServerConfig = {
  livekitUrl: string
  apiKey: string
  apiSecret: string
  maxParticipants: number
  tokenTtlSeconds: number
}

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  const n = Number(raw?.trim())
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback
}

/** LiveKit Cloud / self-hosted credentials — server-only, never exposed to clients except public WSS URL. */
export function readLiveKitServerConfig(): LiveKitServerConfig | null {
  if (stagingExternalIntegrationsDisabled()) return null
  const livekitUrl = readStagingSafeIntegrationEnv("LIVEKIT_URL")
  const apiKey = readStagingSafeIntegrationEnv("LIVEKIT_API_KEY")
  const apiSecret = readStagingSafeIntegrationEnv("LIVEKIT_API_SECRET")
  if (!livekitUrl || !apiKey || !apiSecret) return null

  return {
    livekitUrl,
    apiKey,
    apiSecret,
    maxParticipants: parsePositiveInt(
      readStagingSafeIntegrationEnv("LIVEKIT_MAX_PARTICIPANTS"),
      25
    ),
    tokenTtlSeconds: parsePositiveInt(
      readStagingSafeIntegrationEnv("LIVEKIT_TOKEN_TTL_SECONDS"),
      900
    ),
  }
}

export function isLiveKitConfigured(): boolean {
  return readLiveKitServerConfig() != null
}
