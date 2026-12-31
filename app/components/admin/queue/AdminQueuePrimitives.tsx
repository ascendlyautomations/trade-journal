"use client"

import type { ReactNode } from "react"
import type { AdminNavCountKey, AdminNavCountState } from "@/lib/adminNavCounts"
import { adminNavCountNumeric } from "@/lib/adminNavCounts"
import { useAdminNavCounts } from "@/app/components/admin/AdminNavCountsProvider"

export function AdminPageHeader({
  title,
  subtitle,
  countKey,
  countLabel,
}: {
  title: string
  subtitle?: string
  countKey?: AdminNavCountKey
  countLabel?: string
}) {
  return (
    <header className="tt-admin-queue-header__row">
      <div className="min-w-0">
        <h1 className="tt-admin-queue-header__title">{title}</h1>
        {subtitle ? <p className="tt-admin-queue-header__sub">{subtitle}</p> : null}
        {countKey && countLabel ? (
          <AdminQueueCountChip countKey={countKey} label={countLabel} />
        ) : null}
      </div>
    </header>
  )
}

export function AdminQueueCountChip({
  countKey,
  label,
}: {
  countKey: AdminNavCountKey
  label: string
}) {
  const { getCount } = useAdminNavCounts()
  const state = getCount(countKey)
  const display = formatQueueCountChip(state, label)
  return (
    <span className="tt-admin-queue-count-chip" title={display.title}>
      {display.text}
    </span>
  )
}

function formatQueueCountChip(state: AdminNavCountState, label: string): {
  text: string
  title?: string
} {
  if (state.kind === "loading") {
    return { text: `${label}: …` }
  }
  if (state.kind === "unavailable") {
    return { text: `${label}: —`, title: state.message ?? "Count unavailable" }
  }
  const n = adminNavCountNumeric(state) ?? 0
  return { text: `${label}: ${n}` }
}

export function AdminFilterChip({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={`tt-admin-queue-chip${active ? " tt-admin-queue-chip--active" : ""}`}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

export function AdminFilterBar({
  label,
  children,
}: {
  label?: string
  children: ReactNode
}) {
  return (
    <div className="tt-admin-queue-filter-row">
      {label ? <span className="tt-admin-queue-filter-label">{label}</span> : null}
      {children}
    </div>
  )
}

export function AdminSearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <input
      type="search"
      className="tt-admin-queue-search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={placeholder}
    />
  )
}

export type AdminStatusBadgeTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"

export function AdminStatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode
  tone?: AdminStatusBadgeTone
}) {
  return (
    <span className={`tt-admin-status-badge tt-admin-status-badge--${tone}`}>{children}</span>
  )
}

export function AdminQueueMeta({ children }: { children: ReactNode }) {
  return <p className="tt-admin-queue-meta">{children}</p>
}

export function AdminEmptyState({
  title,
  description,
}: {
  title: string
  description?: string
}) {
  return (
    <div className="tt-admin-queue-empty">
      <p className="font-semibold text-[var(--tt-text)]">{title}</p>
      {description ? <p className="mt-1">{description}</p> : null}
    </div>
  )
}

export function AdminErrorState({ message }: { message: string }) {
  return <p className="tt-admin-queue-error">{message}</p>
}

export function AdminQueueLayout({
  toolbar,
  meta,
  list,
  detail,
  detailOpen,
  onCloseDetail,
  detailWide = false,
}: {
  toolbar?: ReactNode
  meta?: ReactNode
  list: ReactNode
  detail?: ReactNode
  detailOpen: boolean
  onCloseDetail: () => void
  detailWide?: boolean
}) {
  return (
    <section className="tt-admin-queue-panel">
      {toolbar ? <div className="tt-admin-queue-toolbar p-3 pb-0">{toolbar}</div> : null}
      {meta ? <div className="px-3">{meta}</div> : null}
      <div
        className={`tt-admin-queue-split p-3${
          detailOpen
            ? detailWide
              ? " tt-admin-queue-split--detail-wide"
              : " tt-admin-queue-split--detail"
            : ""
        }`}
      >
        <div className="tt-admin-queue-panel">{list}</div>
        {detailOpen && detail ? (
          <>
            <button
              type="button"
              className="tt-admin-queue-backdrop lg:hidden"
              aria-label="Close detail"
              onClick={onCloseDetail}
            />
            <aside className="tt-admin-queue-detail tt-admin-queue-detail--overlay tt-admin-queue-detail__scroll">
              {detail}
            </aside>
          </>
        ) : null}
      </div>
    </section>
  )
}

export function AdminDetailPanel({
  title,
  meta,
  actions,
  children,
  onClose,
}: {
  title: string
  meta?: ReactNode
  actions?: ReactNode
  children: ReactNode
  onClose?: () => void
}) {
  return (
    <div className="tt-admin-queue-detail__card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          {meta ? <div className="text-xs text-[var(--tt-text-muted)]">{meta}</div> : null}
          <h2 className="mt-0.5 text-base font-semibold text-[var(--tt-text)]">{title}</h2>
        </div>
        <div className="tt-admin-queue-detail__actions">
          {actions}
          {onClose ? (
            <button type="button" className="tt-admin-queue-btn" onClick={onClose}>
              Close
            </button>
          ) : null}
        </div>
      </div>
      {children}
    </div>
  )
}

export function AdminFieldBlock({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  return (
    <div className="tt-admin-queue-field-block">
      <p className="tt-admin-queue-field-label">{label}</p>
      <div className="tt-admin-queue-field-body">{children}</div>
    </div>
  )
}