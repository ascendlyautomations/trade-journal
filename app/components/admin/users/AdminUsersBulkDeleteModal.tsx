"use client"

import type { AdminUserListRow } from "@/lib/adminUsersDirectory"

export type BulkDeleteUserRef = { id: string; username: string }
export type BulkDeleteOutcome = {
  deleted: BulkDeleteUserRef[]
  skipped: Array<BulkDeleteUserRef & { reason: string }>
  failed: Array<
    BulkDeleteUserRef & { message: string; step?: string | null; table?: string | null }
  >
}

export function AdminUsersBulkDeleteModal({
  open,
  busy,
  selectedCount,
  rows,
  isRowDeletable,
  rowLabel,
  confirmText,
  onConfirmTextChange,
  outcome,
  onClose,
  onConfirmDelete,
}: {
  open: boolean
  busy: boolean
  selectedCount: number
  rows: AdminUserListRow[]
  isRowDeletable: (row: AdminUserListRow) => boolean
  rowLabel: (row: Pick<AdminUserListRow, "id" | "username">) => string
  confirmText: string
  onConfirmTextChange: (value: string) => void
  outcome: BulkDeleteOutcome | null
  onClose: () => void
  onConfirmDelete: () => void
}) {
  if (!open) return null

  return (
    <div
      className="tt-admin-queue-modal-backdrop"
      onClick={() => {
        if (!busy) onClose()
      }}
    >
      <div
        className="tt-admin-queue-modal-card border-[color:color-mix(in_srgb,var(--tt-negative)_35%,var(--tt-border))]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-[var(--tt-text)]">Delete selected users</h2>
            <p className="mt-1 text-sm text-[var(--tt-text-muted)]">
              Pre-beta cleanup. Uses the same permanent delete workflow as single-user deletion.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            className="tt-admin-queue-btn"
          >
            Close
          </button>
        </div>

        {outcome ? (
          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center text-sm">
              <div className="tt-admin-queue-metric-tile border-[color:color-mix(in_srgb,var(--tt-positive)_30%,var(--tt-border))]">
                <p className="tt-admin-queue-metric-tile__label">Deleted</p>
                <p className="tt-admin-queue-metric-tile__value">{outcome.deleted.length}</p>
              </div>
              <div className="tt-admin-queue-metric-tile border-[color:color-mix(in_srgb,var(--tt-warning)_30%,var(--tt-border))]">
                <p className="tt-admin-queue-metric-tile__label">Skipped</p>
                <p className="tt-admin-queue-metric-tile__value">{outcome.skipped.length}</p>
              </div>
              <div className="tt-admin-queue-metric-tile border-[color:color-mix(in_srgb,var(--tt-negative)_30%,var(--tt-border))]">
                <p className="tt-admin-queue-metric-tile__label">Failed</p>
                <p className="tt-admin-queue-metric-tile__value">{outcome.failed.length}</p>
              </div>
            </div>

            {outcome.skipped.length > 0 ? (
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[var(--tt-text-muted)]">
                  Skipped
                </h3>
                <ul className="mt-2 max-h-32 space-y-1 overflow-y-auto text-sm">
                  {outcome.skipped.map((u) => (
                    <li key={u.id}>
                      <span className="font-medium">{u.username}</span>
                      <span className="text-[var(--tt-text-muted)]"> — {u.reason}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {outcome.failed.length > 0 ? (
              <ul className="mt-2 max-h-40 space-y-2 overflow-y-auto text-sm">
                {outcome.failed.map((u) => (
                  <li
                    key={u.id}
                    className="rounded-md border border-[color:color-mix(in_srgb,var(--tt-negative)_25%,var(--tt-border))] p-2"
                  >
                    <p className="font-medium">{u.username}</p>
                    <p className="text-xs text-[var(--tt-text-muted)]">{u.message}</p>
                  </li>
                ))}
              </ul>
            ) : null}

            {outcome.deleted.length > 0 ? (
              <p className="text-sm text-[var(--tt-text-muted)]">
                Deleted: {outcome.deleted.map((u) => u.username).join(", ")}
              </p>
            ) : null}

            <button type="button" onClick={onClose} className="tt-admin-queue-btn tt-admin-queue-btn--primary w-full">
              Done
            </button>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-[var(--tt-text)]">
              You are about to permanently delete{" "}
              <span className="font-semibold tabular-nums">{selectedCount}</span>{" "}
              {selectedCount === 1 ? "user" : "users"}.
            </p>
            <ul className="max-h-48 space-y-1 overflow-y-auto rounded-md border border-[color:var(--tt-border-subtle)] bg-[var(--tt-surface-nested)] p-3 text-sm">
              {rows.map((row) => (
                <li key={row.id}>
                  {rowLabel(row)}
                  {!isRowDeletable(row) ? (
                    <span className="ml-2 text-xs text-[var(--tt-warning)]">(will be skipped)</span>
                  ) : null}
                </li>
              ))}
            </ul>
            <label className="block text-xs text-[var(--tt-text-muted)]">
              Type <span className="font-mono text-[var(--tt-negative)]">DELETE</span> to confirm
              <input
                value={confirmText}
                onChange={(e) => onConfirmTextChange(e.target.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={busy}
                className="tt-admin-queue-search mt-1 font-mono"
                placeholder="DELETE"
              />
            </label>
            <button
              type="button"
              disabled={busy || confirmText !== "DELETE"}
              onClick={onConfirmDelete}
              className="tt-admin-queue-btn tt-admin-queue-btn--danger w-full"
            >
              {busy ? "Deleting…" : "Permanently delete selected"}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
