import { supabaseServiceRole, getRouteUser } from "@/app/api/_lib/getRouteUser"
import { guardStagingExternalRoute } from "@/lib/env/guardStagingRoute"
import { syncAppleOfferCodeRedemptionReports } from "@/lib/appleOfferCodeRedemptionSync.ts"
import { enumerateUtcDatesInclusive } from "@/lib/appleOfferCodeRedemptionReport.ts"
import { USER_FACING_ERROR_MESSAGES } from "@/lib/userFacingError"

export const runtime = "nodejs"
export const maxDuration = 120

export async function POST(req: Request) {
  const blocked = guardStagingExternalRoute("apple_offer_code_redemption_sync")
  if (blocked) return blocked

  const user = await getRouteUser(req)
  if (!user?.id) {
    return Response.json({ error: USER_FACING_ERROR_MESSAGES.SESSION_EXPIRED }, { status: 401 })
  }

  const { data: adminRow } = await supabaseServiceRole
    .from("admin_users")
    .select("user_id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (!adminRow?.user_id) {
    return Response.json({ error: USER_FACING_ERROR_MESSAGES.UNAUTHORIZED }, { status: 403 })
  }

  let body: { fromDate?: string; toDate?: string } = {}
  try {
    body = (await req.json()) as typeof body
  } catch {
    body = {}
  }

  const toDate = (body.toDate?.trim() || new Date().toISOString().slice(0, 10)).slice(0, 10)
  const fromDate = (body.fromDate?.trim() || toDate).slice(0, 10)
  if (enumerateUtcDatesInclusive(fromDate, toDate).length === 0) {
    return Response.json({ error: "Invalid fromDate/toDate range" }, { status: 400 })
  }
  if (enumerateUtcDatesInclusive(fromDate, toDate).length > 120) {
    return Response.json({ error: "Date range too large (max 120 days per request)" }, { status: 400 })
  }

  const trigger = body.fromDate ? "manual_backfill" : "manual_daily"
  const result = await syncAppleOfferCodeRedemptionReports(supabaseServiceRole, {
    fromDate,
    toDate,
    trigger,
  })

  return Response.json({ ok: result.status === "success" || result.status === "partial", ...result })
}