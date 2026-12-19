"use client"

import Link from "next/link"
import { BookOpen } from "lucide-react"
import { dashV2Card } from "@/app/components/dashboard/v2/dashboardV2Styles"

type DashboardJournalEmptyStateProps = {
  onAddTrade: () => void
  onImportCsv: () => void
  className?: string
}

/**
 * Zero-trade dashboard hero — primary actions without replacing the full dashboard shell.
 */
export default function DashboardJournalEmptyState({
  onAddTrade,
  onImportCsv,
  className = "",
}: DashboardJournalEmptyStateProps) {
  return (
    <section
      className={`${dashV2Card} px-4 py-4 lg:px-5 lg:py-5 ${className}`}
      aria-labelledby="dashboard-journal-empty-heading"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:gap-4">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] text-[color:var(--tt-text-accent)]"
          aria-hidden
        >
          <BookOpen className="h-5 w-5" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <h2
            id="dashboard-journal-empty-heading"
            className="text-base font-semibold text-[color:var(--tt-text)] lg:text-lg"
          >
            Start Your Trading Journal
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-snug text-[color:var(--tt-text-secondary)]">
            Log a trade or import history to populate stats, charts, and insights.
            No sample data.
          </p>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <button type="button" onClick={onAddTrade} className="tt-v2-btn-primary text-sm">
              Add Trade
            </button>
            <button type="button" onClick={onImportCsv} className="tt-v2-btn-secondary text-sm">
              Import CSV
            </button>
            <Link
              href="/settings#broker-integrations"
              className="tt-v2-btn-secondary text-sm text-center"
            >
              Connect Broker
            </Link>
          </div>
        </div>
      </div>
    </section>
  )
}