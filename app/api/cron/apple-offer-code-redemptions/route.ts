import { supabaseServiceRole } from "@/app/api/_lib/getRouteUser"
import { guardStagingExternalRoute } from "@/lib/env/guardStagingRoute"
import { readStagingSafeIntegrationEnv } from "@/lib/env/stagingIntegrationEnv.ts"
import { runDailyAppleOfferCodeSync } from "@/lib/appleOfferCodeRedemptionSync.ts"

export const runtime = "nodejs"
export const maxDuration = 120

function isAuthorizedCron(req: Request): boolean {
  const secret = readStagingSafeIntegrationEnv("CRON_SECRET")
  if (!secret) return false
  const auth = req.headers.get("authorization") ?? ""
  return auth === `Bearer ${secret}`
}

/** Vercel Cron — sync Apple SUBSCRIPTION_OFFER_CODE_REDEMPTION daily reports into Supabase. */
export async function GET(req: Request) {
  const blocked = guardStagingExternalRoute("vercel_cron_apple_offer_code_redemptions")
  if (blocked) return blocked

  if (!isAuthorizedCron(req)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 })
  }

  const lookbackDays = Number(process.env.APPLE_OFFER_CODE_SYNC_LOOKBACK_DAYS ?? 90)
  const result = await runDailyAppleOfferCodeSync(supabaseServiceRole, {
    lookbackDays: Number.isFinite(lookbackDays) ? lookbackDays : 90,
  })

  return Response.json({ ok: result.status !== "error", ...result })
}