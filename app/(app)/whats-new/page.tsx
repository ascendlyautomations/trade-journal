"use client"

import "../../utilityDesktopTheme.css"
import Link from "next/link"
import { useEffect, useState } from "react"
import {
  fetchPublishedPlatformUpdates,
  type PlatformUpdatePublic,
} from "@/lib/platformUpdatesClient"
import {
  PLATFORM_UPDATE_CATEGORY_LABELS,
  type PlatformUpdateCategoryId,
} from "@/lib/platformUpdateDestinations"
import {
  AUTH_UTILITY_CARD_NESTED_CLASS,
  AUTH_UTILITY_LINK_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
  authUtilityPresentationRootProps,
} from "@/lib/authenticatedUtilityPageShell"
import { submissionPageShell } from "@/lib/submissionFormStyles"

export default function WhatsNewPage() {
  const [updates, setUpdates] = useState<PlatformUpdatePublic[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const rows = await fetchPublishedPlatformUpdates()
        if (!cancelled) setUpdates(rows)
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

  return (
    <div
      {...authUtilityPresentationRootProps}
      className={`tt-phase4-dark ${submissionPageShell}`}
    >
      <div className="mx-auto max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[color:var(--tt-text)]">
            What&apos;s New
          </h1>
          <p className={`mt-1 text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
            Product updates and announcements from TradeTraxs.
          </p>
        </div>

        {loading && (
          <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>Loading…</p>
        )}
        {error && (
          <p className="text-sm text-[color:var(--tt-danger,#f87171)]">{error}</p>
        )}

        {!loading && !error && updates.length === 0 && (
          <p className={`text-sm ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>No updates yet.</p>
        )}

        <ul className="space-y-4">
          {updates.map((u) => (
            <li key={u.id} className={AUTH_UTILITY_CARD_NESTED_CLASS}>
              <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wide text-[color:var(--tt-accent)]">
                {PLATFORM_UPDATE_CATEGORY_LABELS[u.category as PlatformUpdateCategoryId]}
                {u.publishedAt && (
                  <span className={`${AUTH_UTILITY_MUTED_TEXT_CLASS} normal-case`}>
                    {new Date(u.publishedAt).toLocaleString()}
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-lg font-semibold text-[color:var(--tt-text)]">
                {u.title}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-[color:var(--tt-text-secondary)]">
                {u.body}
              </p>
              {u.href && (
                <Link href={u.href} className={`mt-3 inline-block text-sm ${AUTH_UTILITY_LINK_CLASS}`}>
                  Open in TradeTraxs →
                </Link>
              )}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}