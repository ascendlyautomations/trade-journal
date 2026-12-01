const STORAGE_PREFIX = "tt.psychologyGuardrail.dismissed."

function keyForTradingDay(tradingDay: string): string {
  return `${STORAGE_PREFIX}${tradingDay}`
}

export function readDismissedGuardrailKeys(tradingDay: string): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = window.localStorage.getItem(keyForTradingDay(tradingDay))
    if (!raw) return new Set()
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return new Set()
    return new Set(parsed.filter((k) => typeof k === "string"))
  } catch {
    return new Set()
  }
}

export function dismissGuardrailNotice(dedupeKey: string, tradingDay: string): void {
  if (typeof window === "undefined") return
  const keys = readDismissedGuardrailKeys(tradingDay)
  keys.add(dedupeKey)
  try {
    window.localStorage.setItem(
      keyForTradingDay(tradingDay),
      JSON.stringify([...keys])
    )
  } catch {
    // ignore quota
  }
}