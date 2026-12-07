/**
 * Shared fixture calendar — relative to FIXTURE_REFERENCE_DATE (default: today America/New_York).
 * Used by WP-000E / WP-000F generators and P3-002 staging date refresh.
 */

export const FIXTURE_JOURNAL_LEGACY_END = "2025-11-29"

/** @param {string} [overrideIso] FIXTURE_REFERENCE_DATE=YYYY-MM-DD */
export function resolveFixtureReferenceDate(overrideIso = process.env.FIXTURE_REFERENCE_DATE) {
  if (overrideIso?.trim()) {
    return parseIsoDateUtc(overrideIso.trim())
  }
  const now = new Date()
  const et = formatEtYmd(now)
  return parseIsoDateUtc(et)
}

export function parseIsoDateUtc(ymd) {
  const [y, m, d] = ymd.split("-").map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

export function formatIsoDateUtc(d) {
  return d.toISOString().slice(0, 10)
}

export function addDaysUtc(d, days) {
  const x = new Date(d)
  x.setUTCDate(x.getUTCDate() + days)
  return x
}

export function isWeekdayUtc(d) {
  const dow = d.getUTCDay()
  return dow >= 1 && dow <= 5
}

/** Last weekday strictly before reference (no future completed trades). */
export function journalEndDateForReference(referenceDate) {
  let d = addDaysUtc(referenceDate, -1)
  while (!isWeekdayUtc(d)) d = addDaysUtc(d, -1)
  return d
}

/** ~90 calendar days ending at journalEnd (matches WP-000E generator span). */
export function journalStartDateForEnd(journalEnd) {
  return addDaysUtc(journalEnd, -89)
}

/**
 * @param {Date} journalEnd target last trade_date
 * @param {string} currentMaxYmd max trade_date on staging (YYYY-MM-DD)
 */
export function computeShiftDays(currentMaxYmd, journalEnd) {
  const current = parseIsoDateUtc(currentMaxYmd)
  const msPerDay = 86400000
  return Math.round((journalEnd.getTime() - current.getTime()) / msPerDay)
}

function formatEtYmd(date) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/New_York",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date)
  const y = parts.find((p) => p.type === "year")?.value
  const m = parts.find((p) => p.type === "month")?.value
  const d = parts.find((p) => p.type === "day")?.value
  return `${y}-${m}-${d}`
}

export function buildReferenceDatePlan(options = {}) {
  const reference = resolveFixtureReferenceDate(options.referenceDate)
  const journalEnd = journalEndDateForReference(reference)
  const journalStart = journalStartDateForEnd(journalEnd)
  return {
    reference_date: formatIsoDateUtc(reference),
    journal_start: formatIsoDateUtc(journalStart),
    journal_end: formatIsoDateUtc(journalEnd),
    legacy_journal_end: FIXTURE_JOURNAL_LEGACY_END,
  }
}