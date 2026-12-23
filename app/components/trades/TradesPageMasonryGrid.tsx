"use client"

import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  distributeMasonryIndices,
  roundRobinMasonryIndices,
  TRADES_MASONRY_COLUMN_GAP_PX,
} from "@/lib/trades/masonryColumnDistribution"

/** Two columns when the journal content area is at least this wide (sidebar-aware). */
export const TRADES_MASONRY_TWO_COLUMN_MIN_WIDTH_PX = 520

export type TradesPageMasonryGridItem = {
  key: string
  id?: string
  selected?: boolean
  children: ReactNode
}

type Props = {
  items: TradesPageMasonryGridItem[]
  className?: string
  emptyState?: ReactNode
}

export default function TradesPageMasonryGrid({
  items,
  className = "",
  emptyState,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const measureRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const rafRef = useRef<number | null>(null)
  const [columnCount, setColumnCount] = useState(2)
  const [columnIndices, setColumnIndices] = useState<number[][]>([])

  const relayout = useCallback(() => {
    const heights = items.map((item) => {
      const el = measureRefs.current.get(item.key)
      return el?.offsetHeight ?? 0
    })
    const next = distributeMasonryIndices(
      items.length,
      columnCount,
      heights,
      TRADES_MASONRY_COLUMN_GAP_PX
    )
    setColumnIndices((prev) => {
      const same =
        prev.length === next.length &&
        prev.every(
          (col, ci) =>
            col.length === next[ci].length &&
            col.every((idx, ii) => idx === next[ci][ii])
        )
      return same ? prev : next
    })
  }, [columnCount, items])

  const scheduleRelayout = useCallback(() => {
    if (rafRef.current != null) return
    rafRef.current = window.requestAnimationFrame(() => {
      rafRef.current = null
      relayout()
    })
  }, [relayout])

  useLayoutEffect(() => {
    const el = containerRef.current
    if (!el) return

    const updateColumnCount = (width: number) => {
      const next =
        width >= TRADES_MASONRY_TWO_COLUMN_MIN_WIDTH_PX ? 2 : 1
      setColumnCount((prev) => (prev !== next ? next : prev))
    }

    updateColumnCount(el.getBoundingClientRect().width)
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width ?? 0
      updateColumnCount(width)
      scheduleRelayout()
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [scheduleRelayout])

  useLayoutEffect(() => {
    setColumnIndices(roundRobinMasonryIndices(items.length, columnCount))
    scheduleRelayout()
  }, [items.length, columnCount, scheduleRelayout])

  useLayoutEffect(() => {
    const observers: ResizeObserver[] = []
    for (const item of items) {
      const el = measureRefs.current.get(item.key)
      if (!el) continue
      const ro = new ResizeObserver(() => scheduleRelayout())
      ro.observe(el)
      observers.push(ro)
    }
    return () => {
      for (const ro of observers) ro.disconnect()
    }
  }, [items, scheduleRelayout, columnIndices])

  useLayoutEffect(() => {
    return () => {
      if (rafRef.current != null) {
        window.cancelAnimationFrame(rafRef.current)
      }
    }
  }, [])

  const setMeasureRef = useCallback((key: string, node: HTMLDivElement | null) => {
    if (node) measureRefs.current.set(key, node)
    else measureRefs.current.delete(key)
  }, [])

  const columnsToRender = useMemo(() => {
    if (columnCount === 1) {
      return [Array.from({ length: items.length }, (_, index) => index)]
    }
    if (
      columnIndices.length === columnCount &&
      columnIndices.some((col) => col.length > 0)
    ) {
      return columnIndices
    }
    return roundRobinMasonryIndices(items.length, columnCount)
  }, [columnCount, columnIndices, items.length])

  if (items.length === 0) {
    return (
      <div
        ref={containerRef}
        className={`tt-trades-v2-empty-state-wrap ${className}`.trim()}
      >
        {emptyState}
      </div>
    )
  }

  const isSingle = columnCount === 1

  return (
    <div
      ref={containerRef}
      className={`tt-trades-v2-masonry${isSingle ? " tt-trades-v2-masonry--single" : ""} ${className}`.trim()}
    >
      {columnsToRender.map((indices, columnIndex) => (
        <div
          key={`masonry-col-${columnIndex}`}
          className="tt-trades-v2-masonry-column"
        >
          {indices.map((itemIndex) => {
            const item = items[itemIndex]
            if (!item) return null
            return (
              <div
                key={item.key}
                id={item.id}
                ref={(node) => setMeasureRef(item.key, node)}
                className={
                  item.selected
                    ? "tt-trades-v2-masonry-item tt-trades-v2-masonry-item--selected"
                    : "tt-trades-v2-masonry-item"
                }
              >
                {item.children}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}