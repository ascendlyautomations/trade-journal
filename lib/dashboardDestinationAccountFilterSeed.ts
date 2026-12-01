const STORAGE_KEY = "tt.dashboard.destinationAccountFilter.v1"

export type DashboardDestinationAccountFilterSeed = {
  accountFilter: string
}

export function writeDashboardDestinationAccountFilterSeed(
  accountFilter: string
): void {
  if (typeof window === "undefined") return
  const trimmed = String(accountFilter ?? "").trim() || "all"
  try {
    window.sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ accountFilter: trimmed } satisfies DashboardDestinationAccountFilterSeed)
    )
  } catch {
    /* ignore quota */
  }
}

export function peekDashboardDestinationAccountFilterSeed():
  | DashboardDestinationAccountFilterSeed
  | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as DashboardDestinationAccountFilterSeed
    if (typeof parsed?.accountFilter !== "string") return null
    return parsed
  } catch {
    return null
  }
}

export function consumeDashboardDestinationAccountFilterSeed():
  | DashboardDestinationAccountFilterSeed
  | null {
  const value = peekDashboardDestinationAccountFilterSeed()
  if (!value) return null
  clearDashboardDestinationAccountFilterSeed()
  return value
}

export function clearDashboardDestinationAccountFilterSeed(): void {
  if (typeof window === "undefined") return
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}