"use client"

import { useId } from "react"
import type { TourRect } from "@/lib/contextualTour/geometry"

type Props = {
  hole: TourRect | null
  viewport: { width: number; height: number }
}

const SCRIM_FILL = "var(--tt-tour-scrim, rgba(15, 23, 42, 0.72))"

export default function ContextualTourScrim({ hole, viewport }: Props) {
  const maskId = useId().replace(/:/g, "")
  if (viewport.width <= 0 || viewport.height <= 0) return null

  if (!hole || hole.width < 2 || hole.height < 2) {
    return (
      <div
        className="pointer-events-auto fixed inset-0 z-[10073]"
        style={{ background: SCRIM_FILL }}
        aria-hidden
      />
    )
  }

  const pad = 4
  const x = Math.max(0, hole.x - pad)
  const y = Math.max(0, hole.y - pad)
  const w = Math.min(viewport.width - x, hole.width + pad * 2)
  const h = Math.min(viewport.height - y, hole.height + pad * 2)
  const rx = 10

  return (
    <svg
      className="pointer-events-auto fixed inset-0 z-[10073] h-full w-full"
      aria-hidden
    >
      <defs>
        <mask id={maskId}>
          <rect width="100%" height="100%" fill="white" />
          <rect x={x} y={y} width={w} height={h} rx={rx} fill="black" />
        </mask>
      </defs>
      <rect
        width="100%"
        height="100%"
        fill={SCRIM_FILL}
        mask={`url(#${maskId})`}
      />
    </svg>
  )
}