function scopedTradeFingerprint(
  trades: ReadonlyArray<{ id?: unknown; updated_at?: unknown; created_at?: unknown }>
): string {
  const ids = trades
    .map((row) => String(row.id ?? ""))
    .filter(Boolean)
  const n = ids.length
  if (n === 0) return "0"
  return `${n}:${ids[0] ?? ""}:${ids[n - 1] ?? ""}`
}

export type PsychologyAnalyticsScope = {
  userId: string
  fingerprint: string
  label: string
  trades: ReadonlyArray<Record<string, unknown>>
}

export function buildPsychologyScopeFingerprint(
  userId: string,
  scopeLabel: string,
  trades: ReadonlyArray<{ id?: unknown; updated_at?: unknown; created_at?: unknown }>
): string {
  return `${userId}|${scopeLabel}|${scopedTradeFingerprint(trades)}`
}

export function createPsychologyAnalyticsScope(
  userId: string,
  scopeLabel: string,
  trades: ReadonlyArray<Record<string, unknown>>
): PsychologyAnalyticsScope {
  return {
    userId,
    label: scopeLabel,
    trades,
    fingerprint: buildPsychologyScopeFingerprint(userId, scopeLabel, trades),
  }
}
