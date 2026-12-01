"use client"

export default function ActivityV2LoadingState() {
  return (
    <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading Activity">
      <div className="flex gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="h-8 w-16 animate-pulse rounded-full bg-[var(--tt-surface-nested)]"
          />
        ))}
      </div>
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="tt-activity-v2-skeleton-row">
          <div className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--tt-surface-nested)]" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-[var(--tt-surface-nested)]" />
            <div className="h-3 w-1/2 animate-pulse rounded bg-[var(--tt-surface-nested)]" />
          </div>
        </div>
      ))}
    </div>
  )
}