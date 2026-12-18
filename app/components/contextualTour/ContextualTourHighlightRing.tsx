"use client"

import type { TourRect } from "@/lib/contextualTour/geometry"

type Props = {
  rect: TourRect | null
}

export default function ContextualTourHighlightRing({ rect }: Props) {
  if (!rect) return null

  return (
    <div
      data-tt-contextual-tour-ring
      className="pointer-events-none fixed z-[10074] rounded-[10px] ring-2 ring-[var(--tt-accent)] ring-offset-2 ring-offset-transparent transition-[top,left,width,height] duration-200 ease-out motion-reduce:transition-none"
      style={{
        left: rect.x,
        top: rect.y,
        width: rect.width,
        height: rect.height,
      }}
      aria-hidden
    />
  )
}
