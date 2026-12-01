"use client"

import Link from "next/link"
import { X } from "lucide-react"
import type { PsychologyGuardrailNotice } from "@/lib/psychology/psychologyGuardrailTypes"
import { dashV2Card, dashV2Label, dashV2SectionTitle } from "./dashboardV2Styles"

type Props = {
  notices: readonly PsychologyGuardrailNotice[]
  onDismiss: (notice: PsychologyGuardrailNotice) => void
  loading?: boolean
}

export default function DashboardV2PsychologyGuardrails({
  notices,
  onDismiss,
  loading,
}: Props) {
  if (loading) {
    return (
      <div
        className={`${dashV2Card} animate-pulse`}
        aria-hidden
        data-testid="dashboard.psychologyGuardrails.loading"
      >
        <div className="h-4 w-40 rounded bg-[color:var(--tt-surface-hover)]" />
        <div className="mt-3 h-10 rounded bg-[color:var(--tt-surface-nested)]" />
      </div>
    )
  }

  if (notices.length === 0) return null

  return (
    <section className="flex flex-col gap-2" data-testid="dashboard.psychologyGuardrails">
      {notices.map((notice) => (
        <article
          key={notice.id}
          className={`${dashV2Card} border-[color:var(--tt-warning)]/35 bg-[color:var(--tt-warning-soft)]`}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className={dashV2SectionTitle}>{notice.title}</p>
              <p className={`mt-2 ${dashV2Label} leading-relaxed text-[color:var(--tt-text-secondary)]`}>
                {notice.message}
              </p>
              <Link
                href="/analytics/psychology"
                className="mt-2 inline-block text-[length:var(--tt-font-caption)] font-medium text-[color:var(--tt-text-link)] hover:underline"
              >
                Open Psychology Analytics
              </Link>
            </div>
            <button
              type="button"
              className="shrink-0 rounded-md p-1 text-[color:var(--tt-text-muted)] hover:bg-[color:var(--tt-surface-hover)] hover:text-[color:var(--tt-text)]"
              aria-label={`Dismiss ${notice.title}`}
              onClick={() => onDismiss(notice)}
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </article>
      ))}
    </section>
  )
}