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
  variant?: "default" | "compact" | "dropdown"
  className?: string
}

function ChecklistCheckbox({
  complete,
  dropdown,
}: {
  complete: boolean
  dropdown: boolean
}) {
  if (!dropdown) {
    return (
      <span className="mt-0.5 shrink-0 text-base leading-none" aria-hidden>
        {complete ? "☑" : "☐"}
      </span>
    )
  }
  return (
    <span
      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
        complete
          ? "border-[color:var(--tt-accent)] bg-[color:var(--tt-accent)] text-[color:var(--tt-on-accent)]"
          : "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-nested)]"
      }`}
      aria-hidden
    >
      {complete ? (
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
          <path
            d="M2 5.2 3.9 7 8 3"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      ) : null}
    </span>
  )
}

function ChecklistItemRow({
  item,
  profileId,
  firstPrivateTradeId,
  onOpenPopularRooms,
  dropdown = false,
}: {
  item: GettingStartedProgress["items"][number]
  profileId?: string
  firstPrivateTradeId?: string | null
  onOpenPopularRooms: () => void
  dropdown?: boolean
}) {
  const help = <HelpHint body={GETTING_STARTED_ITEM_HELP[item.id].body} />

  const rowInteractiveClass = dropdown
    ? "min-w-0 flex-1 rounded-md px-2 py-1.5 text-left transition hover:bg-[color:var(--tt-surface-hover)]"
    : "-mx-2 min-w-0 flex-1 rounded-lg px-2 py-1 text-left transition hover:bg-[color:var(--tt-surface-hover)]"

  const labelRow = (
    <span
      className={`flex min-w-0 flex-1 items-center gap-2.5 text-sm ${
        item.complete
          ? "text-[var(--tt-text-tertiary)]"
          : dropdown
            ? "text-[color:var(--tt-text-secondary)]"
            : "text-[var(--tt-text-muted)]"
      }`}
    >
      <ChecklistCheckbox complete={item.complete} dropdown={dropdown} />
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

  const liClass = dropdown
    ? "flex items-center gap-1 py-0.5"
    : "flex items-center gap-2"

  if (item.complete) {
    return (
      <li className={liClass}>
        {labelRow}
        {help}
      </li>
    )
  }

  if (item.id === "room") {
    return (
      <li className={liClass}>
        <button
          type="button"
          onClick={onOpenPopularRooms}
          className={rowInteractiveClass}
        >
          {labelRow}
        </button>
        {help}
      </li>
    )
  }

  const href = gettingStartedItemHref(item.id, { profileId, firstPrivateTradeId })
  return (
    <li className={liClass}>
      {href ? (
        <Link href={href} className={rowInteractiveClass}>
          {labelRow}
        </Link>
      ) : (
        <div className="min-w-0 flex-1 px-2 py-1.5">{labelRow}</div>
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
  const dropdown = variant === "dropdown"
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
      ? `rounded-xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-md lg:p-4 ${className}`
      : dropdown
        ? className
        : `rounded-xl border border-white/10 bg-white/5 p-6 backdrop-blur-md lg:p-8 ${className}`

  const progressBar = (
    <div
      className={`overflow-hidden rounded-full bg-[var(--tt-surface-raised)] ${
        dropdown ? "mt-3 h-1.5" : compact ? "mt-2.5 h-1.5" : "mt-4 h-2"
      }`}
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
          dropdown
            ? "text-sm font-semibold text-[color:var(--tt-text)]"
            : compact
              ? "text-sm font-semibold text-white lg:text-base"
              : "text-lg font-semibold text-white"
        }
      >
        Getting started
      </h3>
      <p
        className={
          dropdown
            ? "text-xs font-medium tabular-nums text-[color:var(--tt-text-muted)]"
            : "text-xs font-medium tabular-nums text-gray-300 lg:text-sm"
        }
      >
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
                ? "text-sm font-semibold text-white lg:text-base"
                : "text-lg font-semibold text-white lg:text-xl"
            }
          >
            Getting started
          </h3>
          <div className="flex shrink-0 items-center gap-2">
            <p className="text-xs font-medium tabular-nums text-gray-300 lg:text-sm">
              {progressPct}%
            </p>
            <span
              className="text-xs text-gray-400 lg:text-sm"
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
      <div className={shellClass}>
        {showWelcomeHeading && !compact ? (
          <h2 className="mb-4 text-xl font-semibold text-blue-300 lg:mb-5 lg:text-3xl">
            Welcome to TradeTraxs
          </h2>
        ) : null}
        {header}

        {isExpanded ? (
          <>
            {progressBar}

            <ul
              className={
                dropdown
                  ? "mt-3 space-y-0.5"
                  : compact
                    ? "mt-3 space-y-1.5"
                    : "mt-5 space-y-3"
              }
            >
              {items.map((item) => (
                <ChecklistItemRow
                  key={item.id}
                  item={item}
                  profileId={profileId}
                  firstPrivateTradeId={firstPrivateTradeId}
                  onOpenPopularRooms={() => setPopularRoomsOpen(true)}
                  dropdown={dropdown}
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
