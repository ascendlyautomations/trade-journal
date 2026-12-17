"use client"

import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import HelpHint from "@/app/components/ui/HelpHint"
import type { GettingStartedProgress } from "@/lib/gettingStartedChecklist"
import {
  GETTING_STARTED_COLLAPSED_STORAGE_KEY,
  GETTING_STARTED_ITEM_HELP,
  gettingStartedItemHref,
  readGettingStartedCollapsedPreference,
  readGettingStartedSessionDismissed,
  writeGettingStartedCollapsedPreference,
  writeGettingStartedSessionDismissed,
} from "@/lib/gettingStartedChecklist"
import PopularTradeRoomsModal from "./PopularTradeRoomsModal"

export type GettingStartedChecklistProps = {
  progress: GettingStartedProgress
  userId: string
  profileId?: string
  firstPrivateTradeId?: string | null
  onChecklistRefresh?: () => void
  /** When true, always show tasks (no collapse toggle). Used in mobile drawer. */
  alwaysExpanded?: boolean
  /** When false, start collapsed unless user previously expanded. */
  defaultExpanded?: boolean
  /** When true, omit outer card chrome (parent supplies container). */
  embedded?: boolean
  /** Dashboard empty-state: show Welcome headline above Getting Started. */
  showWelcomeHeading?: boolean
  /** Tighter card for zero-trade dashboard (collapsible header + slim progress). */
  variant?: "default" | "compact"
  className?: string
}

function ChecklistItemRow({
  item,
  profileId,
  firstPrivateTradeId,
  onOpenPopularRooms,
}: {
  item: GettingStartedProgress["items"][number]
  profileId?: string
  firstPrivateTradeId?: string | null
  onOpenPopularRooms: () => void
}) {
  const help = <HelpHint body={GETTING_STARTED_ITEM_HELP[item.id].body} />

  const labelRow = (
    <span
      className={`flex min-w-0 flex-1 items-start gap-2.5 text-sm ${
        item.complete
          ? "text-[var(--tt-text-tertiary)]"
          : "text-[var(--tt-text-muted)]"
      }`}
    >
      <span className="mt-0.5 shrink-0 text-base leading-none" aria-hidden>
        {item.complete ? "☑" : "☐"}
      </span>
      <span
        className={
          item.complete
            ? "min-w-0 flex-1 line-through"
            : "min-w-0 flex-1 font-medium text-[var(--tt-text)]"
        }
      >
        {item.label}
      </span>
    </span>
  )

  if (item.complete) {
    return (
      <li className="flex items-center gap-2">
        {labelRow}
        {help}
      </li>
    )
  }

  if (item.id === "room") {
    return (
      <li className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenPopularRooms}
          className="-mx-2 min-w-0 flex-1 rounded-lg px-2 py-1 text-left transition hover:bg-white/5"
        >
          {labelRow}
        </button>
        {help}
      </li>
    )
  }

  const href = gettingStartedItemHref(item.id, { profileId, firstPrivateTradeId })
  return (
    <li className="flex items-center gap-2">
      {href ? (
        <Link
          href={href}
          className="-mx-2 min-w-0 flex-1 rounded-lg px-2 py-1 transition hover:bg-white/5"
        >
          {labelRow}
        </Link>
      ) : (
        <div className="min-w-0 flex-1">{labelRow}</div>
      )}
      {help}
    </li>
  )
}

export default function GettingStartedChecklist({
  progress,
  userId,
  profileId,
  firstPrivateTradeId,
  onChecklistRefresh,
  alwaysExpanded = false,
  defaultExpanded = true,
  embedded = false,
  showWelcomeHeading = false,
  variant = "default",
  className = "",
}: GettingStartedChecklistProps) {
  const compact = variant === "compact"
  const { items, completedCount, totalCount } = progress
  const progressPct =
    totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0

  const [expanded, setExpanded] = useState(true)
  const [popularRoomsOpen, setPopularRoomsOpen] = useState(false)

  useEffect(() => {
    if (alwaysExpanded) {
      setExpanded(true)
      return
    }
    if (readGettingStartedSessionDismissed(userId)) {
      setExpanded(false)
      return
    }
    if (readGettingStartedCollapsedPreference(userId)) {
      setExpanded(false)
      return
    }
    setExpanded(defaultExpanded)
  }, [userId, alwaysExpanded, defaultExpanded])

  const toggleExpanded = useCallback(() => {
    if (alwaysExpanded) return
    setExpanded((prev) => {
      const next = !prev
      if (!next) {
        writeGettingStartedSessionDismissed(userId)
        writeGettingStartedCollapsedPreference(userId, true)
      } else {
        writeGettingStartedCollapsedPreference(userId, false)
      }
      return next
    })
  }, [userId, alwaysExpanded])

  const isExpanded = alwaysExpanded || expanded

  const shellClass = embedded
    ? className
    : compact
      ? `rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md md:p-4 ${className}`
      : `rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-md md:p-8 ${className}`

  const progressBar = (
    <div
      className={`overflow-hidden rounded-full bg-[var(--tt-surface-raised)] ${compact ? "mt-2.5 h-1.5" : "mt-4 h-2"}`}
      role="progressbar"
      aria-valuenow={completedCount}
      aria-valuemin={0}
      aria-valuemax={totalCount}
      aria-label={`Getting started progress: ${completedCount} of ${totalCount} complete`}
    >
      <div
        className="h-full rounded-full bg-gradient-to-r from-[var(--tt-accent)] to-[var(--tt-positive)] transition-[width] duration-300"
        style={{ width: `${progressPct}%` }}
      />
    </div>
  )

  const header = alwaysExpanded ? (
    <div className="flex w-full items-center justify-between gap-3">
      <h3
        className={
          compact
            ? "text-sm font-semibold text-white md:text-base"
            : "text-lg font-semibold text-white"
        }
      >
        Getting started
      </h3>
      <p className="text-xs font-medium tabular-nums text-gray-300 md:text-sm">
        {completedCount}/{totalCount}
      </p>
    </div>
  ) : (
    <button
      type="button"
      onClick={toggleExpanded}
      className="flex w-full items-center gap-3 text-left"
      aria-expanded={isExpanded}
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <h3
            className={
              compact
                ? "text-sm font-semibold text-white md:text-base"
                : "text-lg font-semibold text-white md:text-xl"
            }
          >
            Getting started
          </h3>
          <div className="flex shrink-0 items-center gap-2">
            <p className="text-xs font-medium tabular-nums text-gray-300 md:text-sm">
              {progressPct}%
            </p>
            <span
              className="text-xs text-gray-400 md:text-sm"
              aria-hidden
              title={isExpanded ? "Collapse" : "Expand"}
            >
              {isExpanded ? "▼" : "▶"}
            </span>
          </div>
        </div>
        {!isExpanded ? progressBar : null}
      </div>
    </button>
  )

  return (
    <>
      <div className={shellClass} data-tt-tour-target="dashboardGettingStarted">
        {showWelcomeHeading && !compact ? (
          <h2 className="mb-4 text-xl font-semibold text-blue-300 md:mb-5 md:text-3xl">
            Welcome to TradeTraxs
          </h2>
        ) : null}
        {header}

        {isExpanded ? (
          <>
            {progressBar}

            <ul className={compact ? "mt-3 space-y-1.5" : "mt-5 space-y-3"}>
              {items.map((item) => (
                <ChecklistItemRow
                  key={item.id}
                  item={item}
                  profileId={profileId}
                  firstPrivateTradeId={firstPrivateTradeId}
                  onOpenPopularRooms={() => setPopularRoomsOpen(true)}
                />
              ))}
            </ul>
          </>
        ) : null}
      </div>

      <PopularTradeRoomsModal
        open={popularRoomsOpen}
        onClose={() => setPopularRoomsOpen(false)}
        onJoined={onChecklistRefresh}
      />
    </>
  )
}

export { GETTING_STARTED_COLLAPSED_STORAGE_KEY }
