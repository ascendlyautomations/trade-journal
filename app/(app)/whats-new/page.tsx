"use client"

import "../../utilityDesktopTheme.css"
import Link from "next/link"
import { useEffect, useMemo, useState } from "react"
import SupportSubmissionShell from "@/app/components/support/SupportSubmissionShell"
import {
  fetchPublishedPlatformUpdates,
  type PlatformUpdatePublic,
} from "@/lib/platformUpdatesClient"
import {
  PLATFORM_UPDATE_CATEGORY_LABELS,
  type PlatformUpdateCategoryId,
} from "@/lib/platformUpdateDestinations"
import {
  AUTH_UTILITY_LINK_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

const UPDATE_CARD =
  "rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface)] p-4 md:p-5"

const CATEGORY_BADGE =
  "inline-flex items-center rounded-md border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)] px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[color:var(--tt-accent)]"

function sortUpdatesNewestFirst(rows: PlatformUpdatePublic[]): PlatformUpdatePublic[] {
  return [...rows].sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : 0
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : 0
    return tb - ta
  })
}

function formatPublishedDate(iso: string | null): string | null {
  if (!iso) return null
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

export default function WhatsNewPage() {
  const [updates, setUpdates] = useState<PlatformUpdatePublic[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const rows = await fetchPublishedPlatformUpdates()
        if (!cancelled) setUpdates(sortUpdatesNewestFirst(rows))
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load")
      } finally {
        if (!cancelled) setLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const sorted = useMemo(() => sortUpdatesNewestFirst(updates), [updates])

  return (
    <SupportSubmissionShell>
      <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
        Product updates and announcements from TradeTraxs.
      </p>

      {loading && (
        <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Loading…</p>
      )}
      {error && (
        <p className="text-sm text-[color:var(--tt-danger,#f87171)]">{error}</p>
      )}

      {!loading && !error && sorted.length === 0 && (
        <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>No updates yet.</p>
      )}

      <ul className="space-y-4">
        {sorted.map((u) => {
          const dateLabel = formatPublishedDate(u.publishedAt)
          return (
            <li key={u.id} className={UPDATE_CARD}>
              <div className="flex flex-wrap items-center gap-2">
                <span className={CATEGORY_BADGE}>
                  {PLATFORM_UPDATE_CATEGORY_LABELS[u.category as PlatformUpdateCategoryId]}
                </span>
                {dateLabel ? (
                  <time
                    className="text-xs text-[color:var(--tt-text-muted)]"
                    dateTime={u.publishedAt ?? undefined}
                  >
                    {dateLabel}
                  </time>
                ) : null}
              </div>
              <h2 className="mt-2.5 text-lg font-semibold text-[color:var(--tt-text)]">
                {u.title}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[color:var(--tt-text-secondary)]">
                {u.body}
              </p>
              {u.href ? (
                <Link
                  href={u.href}
                  className={`mt-3 inline-flex items-center gap-1 text-sm font-medium ${AUTH_UTILITY_LINK_CLASS}`}
                >
                  Open in TradeTraxs
                  <span aria-hidden>→</span>
                </Link>
              ) : null}
            </li>
          )
        })}
      </ul>
    </SupportSubmissionShell>
  )
}