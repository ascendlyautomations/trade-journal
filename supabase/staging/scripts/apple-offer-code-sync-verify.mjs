#!/usr/bin/env node
/**
 * Staging-only: verify App Store Connect offer-code redemption reporting + DB sync.
 * Never prints secret values. Refuses production Supabase.
 */
import { readFileSync, existsSync } from "node:fs"
import { resolve, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { createClient } from "@supabase/supabase-js"
import {
  assertStagingSupabaseUrl,
  loadStagingDotEnv,
  stagingRootPath,
} from "./lib/load-staging-env.mjs"
import { appStoreConnectApiConfigured } from "../../../lib/appleAppStoreConnectJwt.ts"
import {
  defaultOfferCodeBackfillFromDateUtc,
  defaultOfferCodeSyncToDateUtc,
  enumerateUtcDatesInclusive,
  fetchDailyOfferCodeRedemptionReport,
} from "../../../lib/appleOfferCodeRedemptionReport.ts"
import { syncAppleOfferCodeRedemptionReports } from "../../../lib/appleOfferCodeRedemptionSync.ts"

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../../..")

const INTEGRATION_KEYS = [
  "APPLE_APP_STORE_PRIVATE_KEY",
  "APPLE_APP_STORE_KEY_ID",
  "APPLE_APP_STORE_ISSUER_ID",
  "APPLE_VENDOR_NUMBER",
  "APPLE_BUNDLE_ID",
]

const PROTECTED_ENV_KEYS = new Set([
  "NEXT_PUBLIC_SUPABASE_URL",
  "NEXT_PUBLIC_SUPABASE_ANON_KEY",
  "SUPABASE_SERVICE_ROLE_KEY",
])

function parseDotEnvFile(path, { override = false, onlyKeys = null } = {}) {
  if (!existsSync(path)) return { loaded: false, path }
  for (const line of readFileSync(path, "utf8").split("\n")) {
    if (!line || line.startsWith("#")) continue
    const i = line.indexOf("=")
    if (i < 0) continue
    const key = line.slice(0, i).trim()
    if (onlyKeys && !onlyKeys.has(key)) continue
    let val = line.slice(i + 1).trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    if (val === "[SENSITIVE]" || val === "TRADETRAXS_STAGING_NEUTRALIZED") continue
    if (PROTECTED_ENV_KEYS.has(key) && process.env[key]?.trim()) continue
    if (override || process.env[key] === undefined) {
      process.env[key] = val
    }
  }
  return { loaded: true, path }
}

function credentialAudit() {
  const stagingIntegrationsDisabled =
    process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS?.trim() === "disabled"
  const rows = INTEGRATION_KEYS.map((key) => ({
    key,
    present: Boolean(process.env[key]?.trim()),
    placeholder:
      process.env[key]?.trim() === "[SENSITIVE]" ||
      (key === "APPLE_APP_STORE_PRIVATE_KEY" &&
        (process.env[key]?.trim()?.length ?? 0) < 32),
    neutralized:
      process.env[key]?.trim() === "TRADETRAXS_STAGING_NEUTRALIZED" || !process.env[key]?.trim(),
  }))
  return {
    stagingIntegrationsDisabled,
    appStoreConnectApiConfigured: appStoreConnectApiConfigured(),
    vars: rows,
  }
}

function summarizeOfferCodes(rows) {
  const byCode = new Map()
  for (const r of rows) {
    const k = (r.offerCode || "").trim().toUpperCase()
    if (!k) continue
    byCode.set(k, (byCode.get(k) ?? 0) + (r.redemptions ?? 0))
  }
  return [...byCode.entries()].sort((a, b) => a[0].localeCompare(b[0]))
}

async function main() {
  loadStagingDotEnv()
  // Never load repo-root `.env.local` here — it may point at production Supabase.
  if (process.env.TRADETRAXS_APPLE_VERIFY_USE_ROOT_ENV === "1") {
    parseDotEnvFile(resolve(repoRoot, ".env.local"), { override: false })
  }
  parseDotEnvFile(resolve(repoRoot, ".env.vercel.preview.apple"), { override: true })
  parseDotEnvFile(resolve(repoRoot, ".env.vercel.prod.apple-vendor"), {
    override: true,
    onlyKeys: new Set(["APPLE_VENDOR_NUMBER"]),
  })

  if (process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS === "disabled") {
    delete process.env.TRADETRAXS_STAGING_EXTERNAL_INTEGRATIONS
  }

  const audit = credentialAudit()
  console.log(JSON.stringify({ phase: "credential_audit", ...audit }, null, 2))

  if (!audit.appStoreConnectApiConfigured) {
    console.log(
      JSON.stringify({
        phase: "abort",
        reason:
          "App Store Connect env incomplete. Copy integration vars into supabase/staging/.env.local from the Vercel Dashboard (vercel env pull often yields [SENSITIVE] placeholders without decrypt permission).",
      })
    )
    process.exit(1)
  }

  if (audit.vars.some((v) => v.placeholder)) {
    console.log(
      JSON.stringify({
        phase: "abort",
        reason:
          "One or more Apple env values look like CLI placeholders, not real credentials. Paste values from Vercel Dashboard into supabase/staging/.env.local (see .env.local.example).",
        vars: audit.vars.map((v) => ({ key: v.key, placeholder: v.placeholder })),
      })
    )
    process.exit(1)
  }

  assertStagingSupabaseUrl()
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!serviceKey) {
    console.log(JSON.stringify({ phase: "abort", reason: "SUPABASE_SERVICE_ROLE_KEY missing" }))
    process.exit(1)
  }

  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    serviceKey
  )

  const toDate = defaultOfferCodeSyncToDateUtc()
  const fromDate = defaultOfferCodeBackfillFromDateUtc(new Date(), 90)
  const probeDates = enumerateUtcDatesInclusive(fromDate, toDate).slice(-14)

  const probe = { fromDate, toDate, sampleDays: probeDates.length, apiResults: [] }
  let sampleRows = []

  for (const date of probeDates) {
    const fetched = await fetchDailyOfferCodeRedemptionReport(date)
    if (!fetched.ok) {
      probe.apiResults.push({
        date,
        ok: false,
        reason: fetched.reason,
        status: fetched.status ?? null,
        message: fetched.message ?? null,
      })
      continue
    }
    probe.apiResults.push({ date, ok: true, rowCount: fetched.rows.length })
    if (fetched.rows.length && sampleRows.length < 50) {
      sampleRows = sampleRows.concat(fetched.rows.slice(0, 20))
    }
  }

  const offerSummary = summarizeOfferCodes(sampleRows)
  console.log(
    JSON.stringify(
      {
        phase: "api_probe",
        probe,
        distinctOfferCodesInSample: offerSummary.map(([code, redemptions]) => ({
          offerCode: code,
          redemptionsInSample: redemptions,
        })),
      },
      null,
      2
    )
  )

  const { data: affiliates } = await supabase.from("affiliates").select("id, code, is_active")
  const affiliateCodes = new Set(
    (affiliates ?? []).map((a) => String(a.code ?? "").trim().toUpperCase()).filter(Boolean)
  )
  const unmatchedFromSample = offerSummary
    .map(([code]) => code)
    .filter((code) => !affiliateCodes.has(code))

  console.log(
    JSON.stringify(
      {
        phase: "affiliate_code_match_preview",
        stagingAffiliateCount: affiliates?.length ?? 0,
        unmatchedOfferCodesInSample: unmatchedFromSample,
      },
      null,
      2
    )
  )

  const { count: rowsBefore } = await supabase
    .from("apple_offer_code_redemption_daily")
    .select("id", { count: "exact", head: true })

  const sync1 = await syncAppleOfferCodeRedemptionReports(supabase, {
    fromDate,
    toDate,
    trigger: "manual_backfill",
  })

  const { count: rowsAfter1 } = await supabase
    .from("apple_offer_code_redemption_daily")
    .select("id", { count: "exact", head: true })

  const sync2 = await syncAppleOfferCodeRedemptionReports(supabase, {
    fromDate,
    toDate,
    trigger: "manual_backfill",
  })

  const { count: rowsAfter2 } = await supabase
    .from("apple_offer_code_redemption_daily")
    .select("id", { count: "exact", head: true })

  const { data: adminStatsView, error: adminStatsErr } = await supabase
    .from("affiliates")
    .select("id, code, is_active")

  const { data: appleSums } = await supabase
    .from("apple_offer_code_redemption_daily")
    .select("affiliate_id, offer_code, redemptions")

  const appleByAffiliate = new Map()
  const appleUnmatched = new Map()
  for (const row of appleSums ?? []) {
    const n = Number(row.redemptions ?? 0)
    if (row.affiliate_id) {
      appleByAffiliate.set(
        row.affiliate_id,
        (appleByAffiliate.get(row.affiliate_id) ?? 0) + n
      )
    } else {
      const code = String(row.offer_code ?? "").toUpperCase()
      appleUnmatched.set(code, (appleUnmatched.get(code) ?? 0) + n)
    }
  }

  const redemptionStatsPreview = (adminStatsView ?? []).map((a) => ({
    affiliate_id: a.id,
    affiliate_code: a.code,
    is_active: a.is_active,
    apple_redemptions: appleByAffiliate.get(a.id) ?? 0,
  }))

  const { data: lastSync } = await supabase.rpc("apple_offer_code_last_successful_sync_at")

  const { data: unmatchedRows } = await supabase
    .from("apple_offer_code_redemption_daily")
    .select("offer_code")
    .is("affiliate_id", null)
    .gt("redemptions", 0)
    .limit(50)

  const unmatchedDaily = [
    ...new Set((unmatchedRows ?? []).map((r) => String(r.offer_code ?? "").toUpperCase())),
  ].sort()

  console.log(
    JSON.stringify(
      {
        phase: "staging_sync",
        dateRange: { fromDate, toDate },
        sync1,
        sync2,
        dailyRowCount: { before: rowsBefore, afterFirst: rowsAfter1, afterSecond: rowsAfter2 },
        idempotentRowCount: rowsAfter1 === rowsAfter2,
        idempotentUpsertTotals: sync1.rowsUpserted === sync2.rowsUpserted,
        adminStatsError: adminStatsErr?.message ?? null,
        redemptionStatsPreview,
        appleRedemptionsUnmatchedByCode: Object.fromEntries(appleUnmatched),
        appleLastSyncedAt: lastSync,
        unmatchedOfferCodesInDb: unmatchedDaily,
      },
      null,
      2
    )
  )

  const httpErrors = probe.apiResults.filter((r) => !r.ok && r.reason === "http_error")
  const failed =
    !audit.appStoreConnectApiConfigured ||
    sync1.status === "error" ||
    httpErrors.length > 0

  process.exit(failed ? 1 : 0)
}

main().catch((e) => {
  console.error(JSON.stringify({ phase: "fatal", message: e?.message ?? String(e) }))
  process.exit(1)
})