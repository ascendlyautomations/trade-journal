import { gunzipSync } from "node:zlib"
import { readStagingSafeIntegrationEnv } from "./env/stagingIntegrationEnv.ts"
import {
  createAppStoreConnectBearerToken,
  readAppStoreConnectJwtConfig,
} from "./appleAppStoreConnectJwt.ts"

const SALES_REPORTS_URL = "https://api.appstoreconnect.apple.com/v1/salesReports"

export type ParsedOfferCodeRedemptionRow = {
  reportDate: string
  offerCode: string
  subscriptionAppleId: string
  subscriptionName: string | null
  territory: string
  offerReferenceName: string | null
  appAppleId: string | null
  redemptions: number
}

export function decodeAppleSalesReportGzip(buffer: Buffer): string {
  if (buffer.length >= 2 && buffer[0] === 0x50 && buffer[1] === 0x4b) {
    throw new Error("APPLE_SALES_REPORT_ZIP_CONTAINER")
  }
  return gunzipSync(buffer).toString("utf8")
}

/** Apple offer-code report uses MM/DD/YYYY. */
export function parseAppleOfferReportDate(raw: string): string | null {
  const t = raw.trim()
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(t)
  if (!m) return null
  const mm = m[1].padStart(2, "0")
  const dd = m[2].padStart(2, "0")
  return `${m[3]}-${mm}-${dd}`
}

export function parseSubscriptionOfferCodeRedemptionTsv(tsv: string): ParsedOfferCodeRedemptionRow[] {
  const lines = tsv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  if (lines.length < 2) return []

  const header = lines[0].split("\t").map((h) => h.trim())
  const col = (name: string) => header.indexOf(name)

  const iDate = col("Date")
  const iSubId = col("Subscription Apple ID")
  const iSubName = col("Subscription Name")
  const iOfferRef = col("Offer Reference Name")
  const iOfferCode = col("Offer Code")
  const iTerritory = col("Territory")
  const iRedemptions = col("Redemptions")
  const iAppId = col("App Apple ID")

  if (iDate < 0 || iSubId < 0 || iTerritory < 0 || iRedemptions < 0) {
    throw new Error("APPLE_OFFER_REPORT_UNEXPECTED_COLUMNS")
  }

  const out: ParsedOfferCodeRedemptionRow[] = []
  for (let li = 1; li < lines.length; li++) {
    const cols = lines[li].split("\t")
    const reportDate = parseAppleOfferReportDate(cols[iDate] ?? "")
    if (!reportDate) continue
    const redemptions = Math.max(0, Math.floor(Number(cols[iRedemptions] ?? 0) || 0))
    if (redemptions <= 0) continue

    out.push({
      reportDate,
      offerCode: (cols[iOfferCode] ?? "").trim(),
      subscriptionAppleId: String(cols[iSubId] ?? "").trim(),
      subscriptionName:
        iSubName >= 0 ? (cols[iSubName] ?? "").trim() || null : null,
      territory: String(cols[iTerritory] ?? "").trim().toUpperCase(),
      offerReferenceName:
        iOfferRef >= 0 ? (cols[iOfferRef] ?? "").trim() || null : null,
      appAppleId: iAppId >= 0 ? (cols[iAppId] ?? "").trim() || null : null,
      redemptions,
    })
  }
  return out
}

export type FetchOfferCodeRedemptionReportResult =
  | { ok: true; rows: ParsedOfferCodeRedemptionRow[] }
  | { ok: false; reason: "not_configured" | "http_error" | "not_found" | "decode_error"; status?: number; message?: string }

export async function fetchDailyOfferCodeRedemptionReport(
  reportDateIso: string,
  fetchImpl: typeof fetch = fetch
): Promise<FetchOfferCodeRedemptionReportResult> {
  const vendorNumber = readStagingSafeIntegrationEnv("APPLE_VENDOR_NUMBER")?.trim()
  const jwtConfig = readAppStoreConnectJwtConfig()
  if (!vendorNumber || !jwtConfig) {
    return { ok: false, reason: "not_configured" }
  }

  const params = new URLSearchParams({
    "filter[reportType]": "SUBSCRIPTION_OFFER_CODE_REDEMPTION",
    "filter[reportSubType]": "SUMMARY",
    "filter[frequency]": "DAILY",
    "filter[version]": "1_0",
    "filter[vendorNumber]": vendorNumber,
    "filter[reportDate]": reportDateIso,
  })

  const token = createAppStoreConnectBearerToken(jwtConfig)
  const res = await fetchImpl(`${SALES_REPORTS_URL}?${params.toString()}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/a-gzip",
    },
  })

  if (res.status === 404) {
    return { ok: false, reason: "not_found" }
  }
  if (!res.ok) {
    let message = res.statusText
    try {
      const errBody = (await res.json()) as { errors?: { detail?: string }[] }
      message = errBody.errors?.[0]?.detail ?? message
    } catch {
      // binary or empty
    }
    return { ok: false, reason: "http_error", status: res.status, message }
  }

  const buf = Buffer.from(await res.arrayBuffer())
  try {
    const tsv = decodeAppleSalesReportGzip(buf)
    return { ok: true, rows: parseSubscriptionOfferCodeRedemptionTsv(tsv) }
  } catch (e) {
    return {
      ok: false,
      reason: "decode_error",
      message: e instanceof Error ? e.message : String(e),
    }
  }
}

/** Dates from `from` through `to` inclusive (UTC calendar). */
export function enumerateUtcDatesInclusive(fromIso: string, toIso: string): string[] {
  const from = new Date(`${fromIso}T00:00:00.000Z`)
  const to = new Date(`${toIso}T00:00:00.000Z`)
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
    return []
  }
  const dates: string[] = []
  const cur = new Date(from)
  while (cur <= to) {
    dates.push(cur.toISOString().slice(0, 10))
    cur.setUTCDate(cur.getUTCDate() + 1)
  }
  return dates
}

export function defaultOfferCodeSyncToDateUtc(now: Date = new Date()): string {
  const d = new Date(now)
  d.setUTCDate(d.getUTCDate() - 2)
  return d.toISOString().slice(0, 10)
}

export function defaultOfferCodeBackfillFromDateUtc(
  now: Date = new Date(),
  lookbackDays = 90
): string {
  const d = new Date(now)
  d.setUTCDate(d.getUTCDate() - lookbackDays)
  return d.toISOString().slice(0, 10)
}