"use client"

import { memo } from "react"

type StorySlideProgressStripProps = {
  slideCount: number
  activeIndex: number
  /** 0–1 fill on the active segment; omit for discrete (e.g. owner preview). */
  activeSegmentProgress?: number | null
}

function segmentClass(index: number, activeIndex: number): string {
  if (index < activeIndex) return "bg-white/95"
  if (index === activeIndex) return "bg-white/35"
  return "bg-white/35"
}

function StorySlideProgressStrip({
  slideCount,
  activeIndex,
  activeSegmentProgress,
}: StorySlideProgressStripProps) {
  if (slideCount <= 1) return null

  const clampedIndex = Math.min(Math.max(activeIndex, 0), slideCount - 1)
  const progress =
    activeSegmentProgress == null
      ? null
      : Math.min(1, Math.max(0, activeSegmentProgress))

  return (
    <div
      className="flex w-full gap-1 px-1"
      role="progressbar"
      aria-valuenow={clampedIndex + 1}
      aria-valuemin={1}
      aria-valuemax={slideCount}
      aria-label={`Story ${clampedIndex + 1} of ${slideCount}`}
    >
      {Array.from({ length: slideCount }, (_, index) => {
        const base = segmentClass(index, clampedIndex)
        if (index === clampedIndex && progress != null) {
          return (
            <div
              key={index}
              className="relative h-0.5 min-w-0 flex-1 overflow-hidden rounded-full bg-white/35"
            >
              <div
                className="absolute inset-y-0 left-0 rounded-full bg-white/95 transition-[width] duration-75 ease-linear"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          )
        }
        return (
          <div
            key={index}
            className={`h-0.5 min-w-0 flex-1 rounded-full ${base}`}
          />
        )
      })}
    </div>
  )
}

export default memo(StorySlideProgressStrip)