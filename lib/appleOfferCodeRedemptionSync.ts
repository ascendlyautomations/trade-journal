import type { SupabaseClient } from "@supabase/supabase-js"
import {
  defaultOfferCodeBackfillFromDateUtc,
  defaultOfferCodeSyncToDateUtc,
  enumerateUtcDatesInclusive,
  fetchDailyOfferCodeRedemptionReport,
  type ParsedOfferCodeRedemptionRow,
} from "@/lib/appleOfferCodeRedemptionReport.ts"
import { appStoreConnectApiConfigured } from "@/lib/appleAppStoreConnectJwt.ts"

export type OfferCodeSyncTrigger = "cron" | "manual_backfill" | "manual_daily"

export type OfferCodeSyncResult = {
  runId: string | null
  status: "success" | "partial" | "error" | "skipped"
  daysAttempted: number
  daysWithData: number
  rowsUpserted: number
  fromDate: string
  toDate: string
  errors: string[]
}

function rowsToRpcPayload(
  rows: ParsedOfferCodeRedemptionRow[],
  syncedAt: string
): Record<string, unknown>[] {
  return rows.map((r) => ({
    report_date: r.reportDate,
    offer_code: r.offerCode,
    subscription_apple_id: r.subscriptionAppleId,
    subscription_name: r.subscriptionName,
    territory: r.territory,
    offer_reference_name: r.offerReferenceName,
    app_apple_id: r.appAppleId,
    redemptions: r.redemptions,
    synced_at: syncedAt,
  }))
}

export async function syncAppleOfferCodeRedemptionReports(
  supabase: SupabaseClient,
  input: {
    fromDate: string
    toDate: string
    trigger: OfferCodeSyncTrigger
    lookbackIfEmpty?: boolean
  }
): Promise<OfferCodeSyncResult> {
  const errors: string[] = []
  if (!appStoreConnectApiConfigured()) {
    return {
      runId: null,
      status: "skipped",
      daysAttempted: 0,
      daysWithData: 0,
      rowsUpserted: 0,
      fromDate: input.fromDate,
      toDate: input.toDate,
      errors: ["app_store_connect_not_configured"],
    }
  }

  const { data: runRow, error: runErr } = await supabase
    .from("apple_offer_code_sync_runs")
    .insert({
      status: "running",
      trigger_kind: input.trigger,
      from_report_date: input.fromDate,
      to_report_date: input.toDate,
    })
    .select("id")
    .single()

  if (runErr || !runRow?.id) {
    return {
      runId: null,
      status: "error",
      daysAttempted: 0,
      daysWithData: 0,
      rowsUpserted: 0,
      fromDate: input.fromDate,
      toDate: input.toDate,
      errors: [runErr?.message ?? "sync_run_insert_failed"],
    }
  }

  const runId = String(runRow.id)
  const dates = enumerateUtcDatesInclusive(input.fromDate, input.toDate)
  let daysWithData = 0
  let rowsUpserted = 0
  const syncedAt = new Date().toISOString()

  for (const date of dates) {
    const fetched = await fetchDailyOfferCodeRedemptionReport(date)
    if (!fetched.ok) {
      if (fetched.reason === "not_found") continue
      errors.push(`${date}:${fetched.reason}${fetched.message ? `:${fetched.message}` : ""}`)
      continue
    }
    if (fetched.rows.length === 0) continue
    daysWithData += 1

    const { data: upserted, error: upsertErr } = await supabase.rpc(
      "upsert_apple_offer_code_redemption_rows",
      { p_rows: rowsToRpcPayload(fetched.rows, syncedAt) }
    )
    if (upsertErr) {
      errors.push(`${date}:upsert:${upsertErr.message}`)
      continue
    }
    rowsUpserted += Number(upserted ?? 0)
  }

  const status: OfferCodeSyncResult["status"] =
    errors.length === 0 ? "success" : daysWithData > 0 || rowsUpserted > 0 ? "partial" : "error"

  await supabase
    .from("apple_offer_code_sync_runs")
    .update({
      status,
      finished_at: new Date().toISOString(),
      days_attempted: dates.length,
      days_with_data: daysWithData,
      rows_upserted: rowsUpserted,
      error_message: errors.length ? errors.slice(0, 20).join("; ") : null,
    })
    .eq("id", runId)

  return {
    runId,
    status,
    daysAttempted: dates.length,
    daysWithData,
    rowsUpserted,
    fromDate: input.fromDate,
    toDate: input.toDate,
    errors,
  }
}

/** Daily cron: last ~2 days through configured lookback when no prior sync. */
export async function runDailyAppleOfferCodeSync(
  supabase: SupabaseClient,
  options?: { lookbackDays?: number }
): Promise<OfferCodeSyncResult> {
  const lookbackDays = options?.lookbackDays ?? 90
  const toDate = defaultOfferCodeSyncToDateUtc()
  let fromDate = defaultOfferCodeBackfillFromDateUtc(new Date(), 3)

  const { data: lastRun } = await supabase
    .from("apple_offer_code_sync_runs")
    .select("to_report_date, finished_at")
    .in("status", ["success", "partial"])
    .order("finished_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (lastRun?.to_report_date) {
    const d = new Date(`${String(lastRun.to_report_date)}T00:00:00.000Z`)
    d.setUTCDate(d.getUTCDate() - 1)
    fromDate = d.toISOString().slice(0, 10)
  } else {
    fromDate = defaultOfferCodeBackfillFromDateUtc(new Date(), lookbackDays)
  }

  if (fromDate > toDate) fromDate = toDate

  return syncAppleOfferCodeRedemptionReports(supabase, {
    fromDate,
    toDate,
    trigger: "cron",
  })
}