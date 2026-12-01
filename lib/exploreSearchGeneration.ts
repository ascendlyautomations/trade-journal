/**
 * Monotonic search generation — drop stale Explore search responses.
 */
export function nextExploreSearchGeneration(current: number): {
  generation: number
  next: number
} {
  const next = current + 1
  return { generation: next, next }
}

export function isExploreSearchGenerationStale(
  expected: number,
  current: number
): boolean {
  return expected !== current
}