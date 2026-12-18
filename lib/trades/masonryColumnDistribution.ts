/** Gap between stacked cards in one column (pixels). */
export const TRADES_MASONRY_COLUMN_GAP_PX = 10

/** Default height estimate before first measure (pixels). */
export const TRADES_MASONRY_DEFAULT_ITEM_HEIGHT_PX = 280

/**
 * Place items in sort order into the currently shortest column.
 * First `columnCount` items seed one per column for a balanced top row.
 */
export function distributeMasonryIndices(
  itemCount: number,
  columnCount: number,
  itemHeights: readonly number[],
  gapPx: number = TRADES_MASONRY_COLUMN_GAP_PX
): number[][] {
  const count = Math.max(1, Math.floor(columnCount))
  const cols: number[][] = Array.from({ length: count }, () => [])
  if (itemCount <= 0) return cols

  if (count === 1) {
    for (let i = 0; i < itemCount; i++) cols[0].push(i)
    return cols
  }

  const colHeights = Array(count).fill(0)
  for (let i = 0; i < itemCount; i++) {
    const h =
      itemHeights[i] != null && itemHeights[i] > 0
        ? itemHeights[i]
        : TRADES_MASONRY_DEFAULT_ITEM_HEIGHT_PX

    let col = 0
    if (i < count) {
      col = i
    } else {
      let minHeight = colHeights[0]
      col = 0
      for (let c = 1; c < count; c++) {
        if (colHeights[c] < minHeight) {
          minHeight = colHeights[c]
          col = c
        }
      }
    }

    cols[col].push(i)
    colHeights[col] += h + gapPx
  }

  return cols
}

export function roundRobinMasonryIndices(
  itemCount: number,
  columnCount: number
): number[][] {
  const count = Math.max(1, Math.floor(columnCount))
  const cols: number[][] = Array.from({ length: count }, () => [])
  for (let i = 0; i < itemCount; i++) {
    cols[i % count].push(i)
  }
  return cols
}