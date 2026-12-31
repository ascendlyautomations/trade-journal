"use client"

export function AdminPagination({
  rangeStart,
  rangeEnd,
  total,
  currentPage,
  totalPages,
  listLoading,
  canPrev,
  canNext,
  onPrev,
  onNext,
  onGoToPage,
}: {
  rangeStart: number
  rangeEnd: number
  total: number
  currentPage: number
  totalPages: number
  listLoading: boolean
  canPrev: boolean
  canNext: boolean
  onPrev: () => void
  onNext: () => void
  onGoToPage: (page: number) => void
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="tt-admin-queue-meta">
        <span className="tabular-nums">
          Showing {rangeStart}–{rangeEnd} of {total}
        </span>
        <span className="mx-2">·</span>
        <span className="tabular-nums">
          Page {currentPage} of {totalPages}
        </span>
        {listLoading ? <span className="ml-2">Loading…</span> : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={!canPrev || listLoading}
          onClick={onPrev}
          className="tt-admin-queue-btn"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={!canNext || listLoading}
          onClick={onNext}
          className="tt-admin-queue-btn"
        >
          Next
        </button>
        {totalPages > 1 && totalPages <= 12 ? (
          <div className="flex flex-wrap gap-1 border-l border-[color:var(--tt-border-subtle)] pl-2">
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                disabled={listLoading || p === currentPage}
                onClick={() => onGoToPage(p)}
                className={`tt-admin-queue-chip min-w-[2rem] tabular-nums${
                  p === currentPage ? " tt-admin-queue-chip--active" : ""
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}