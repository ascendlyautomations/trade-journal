/** Scopes that require paginating through the full filtered V2 cursor to match client semantics. */
export function journalScopeRequiresCompletePagination(input: {
  timeFilter: string
  customRangeStart: string
  customRangeEnd: string
  selectedDate?: string
}): boolean {
  if (input.selectedDate?.trim()) return false
  if (input.timeFilter === "all") return true
  if (input.timeFilter === "custom") {
    return Boolean(input.customRangeStart.trim() && input.customRangeEnd.trim())
  }
  return false
}