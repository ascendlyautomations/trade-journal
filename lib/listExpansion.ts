/** Shared collapsed list limits for presentation-only "Show more" rows. */

export function visibleListSlice<T>(
  items: readonly T[],
  expanded: boolean,
  limit: number
): T[] {
  if (expanded || items.length <= limit) return [...items]
  return items.slice(0, limit)
}

export function listExpansionControlVisible(
  itemCount: number,
  limit: number
): boolean {
  return itemCount > limit
}