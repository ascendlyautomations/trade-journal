import { readStagingSafeIntegrationEnv } from "@/lib/env/stagingIntegrationEnv.ts"

/** Shared secret auth for LiveKit outbox processor (Supabase pg_net / pg_cron / manual). */
export function isLiveKitOutboxProcessorAuthorized(req: Request): boolean {
  const secret =
    readStagingSafeIntegrationEnv("LIVEKIT_OUTBOX_WEBHOOK_SECRET") ||
    readStagingSafeIntegrationEnv("CRON_SECRET")
  if (!secret) return false
  const auth = req.headers.get("authorization") ?? ""
  return auth === `Bearer ${secret}`
}
