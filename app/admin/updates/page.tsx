"use client"

import Link from "next/link"
import CustomSelect from "@/app/components/CustomSelect"
import {
  AdminEmptyState,
  AdminErrorState,
  AdminPageHeader,
  AdminStatusBadge,
} from "@/app/components/admin/queue/AdminQueuePrimitives"
import { getCurrentAdminCheckResult } from "@/lib/adminUsers"
import {
  ADMIN_QUEUE_SELECT_TRIGGER,
  ADMIN_QUEUE_TEXTAREA_CLASS,
  adminQueueFormatDateTime,
} from "@/lib/adminQueueUi"
import {
  PLATFORM_UPDATE_CATEGORIES,
  PLATFORM_UPDATE_CATEGORY_LABELS,
  PLATFORM_UPDATE_DESTINATIONS,
  PLATFORM_UPDATE_DESTINATION_LABELS,
  type PlatformUpdateCategoryId,
  type PlatformUpdateDestinationId,
} from "@/lib/platformUpdateDestinations"
import {
  createAdminPlatformUpdate,
  deleteAdminPlatformUpdate,
  fetchAdminPlatformUpdates,
  patchAdminPlatformUpdate,
  publishAdminPlatformUpdate,
  type AdminPlatformUpdate,
} from "@/lib/platformUpdatesClient"
import { useCallback, useEffect, useMemo, useState } from "react"

const ADMIN_QUEUE_FIELD_INPUT =
  "mt-1 w-full rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] px-3 py-2 text-sm text-[var(--tt-text)] placeholder:text-[var(--tt-text-muted)]"

const emptyForm = {
  title: "",
  body: "",
  category: "announcement" as PlatformUpdateCategoryId,
  destination: "whats_new" as PlatformUpdateDestinationId,
  sendPush: false,
}

export default function AdminUpdatesPage() {
  const [allowed, setAllowed] = useState(false)
  const [checking, setChecking] = useState(true)
  const [updates, setUpdates] = useState<AdminPlatformUpdate[]>([])
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmPublish, setConfirmPublish] = useState(false)
  const [busy, setBusy] = useState(false)
  const [publishNotice, setPublishNotice] = useState<string | null>(null)
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null)
  const [deleteTargetPublished, setDeleteTargetPublished] = useState(false)

  const load = useCallback(async () => {
    const rows = await fetchAdminPlatformUpdates()
    setUpdates(rows)
  }, [])

  useEffect(() => {
    ;(async () => {
      const check = await getCurrentAdminCheckResult()
      setAllowed(check.isAdmin)
      setChecking(false)
      if (check.isAdmin) {
        try {
          await load()
        } catch (e) {
          setError(e instanceof Error ? e.message : "Failed to load")
        }
      }
    })()
  }, [load])

  const grouped = useMemo(
    () => ({
      drafts: updates.filter((u) => u.status === "draft"),
      published: updates.filter((u) => u.status === "published"),
    }),
    [updates]
  )

  function startCreate() {
    setEditingId(null)
    setForm(emptyForm)
  }

  function startEdit(row: AdminPlatformUpdate) {
    if (row.status !== "draft") return
    setEditingId(row.id)
    setForm({
      title: row.title,
      body: row.body,
      category: row.category,
      destination: row.destination,
      sendPush: row.sendPush,
    })
  }

  async function persistDraftId(): Promise<string> {
    if (editingId) {
      await patchAdminPlatformUpdate(editingId, {
        title: form.title,
        body: form.body,
        category: form.category,
        destination: form.destination,
        sendPush: form.sendPush,
      })
      return editingId
    }
    const created = await createAdminPlatformUpdate({
      title: form.title,
      body: form.body,
      category: form.category,
      destination: form.destination,
      sendPush: form.sendPush,
    })
    setEditingId(created.id)
    return created.id
  }

  async function saveDraft() {
    setBusy(true)
    setError(null)
    try {
      await persistDraftId()
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Save failed")
    } finally {
      setBusy(false)
    }
  }

  async function runPublish() {
    setBusy(true)
    setError(null)
    setPublishNotice(null)
    try {
      const id = await persistDraftId()
      const result = await publishAdminPlatformUpdate(id)
      setConfirmPublish(false)
      await load()
      startCreate()
      if (result.pushDelivery) {
        const d = result.pushDelivery
        if (d.successCount > 0) {
          setPublishNotice(
            `Published. Push delivered to ${d.successCount} device(s)` +
              (d.failedCount > 0 ? ` (${d.failedCount} failed).` : ".")
          )
        } else {
          setError(
            `Published to What's New, but push did not deliver. ` +
              `Broadcast ${d.status}; tokens in DB: ${d.iosTokenRows}; ` +
              `attempted ${d.attemptedCount}; ` +
              (d.lastApnsFailureReason
                ? `reason: ${d.lastApnsFailureReason}`
                : "check Vercel logs for [platform-update-broadcast].")
          )
        }
        if (d.incomplete) {
          setPublishNotice(
            (prev) => `${prev ?? ""} Broadcast still sending (large audience).`.trim()
          )
        }
      } else {
        setPublishNotice("Published (no push requested).")
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Publish failed")
    } finally {
      setBusy(false)
    }
  }

  if (checking) {
    return <p className="tt-admin-page-message">Checking access…</p>
  }
  if (!allowed) {
    return <p className="tt-admin-page-message text-[var(--tt-status-danger-text,var(--tt-text))]">Admin access required.</p>
  }

  return (
    <div className="tt-admin-page">
      <div className="tt-admin-queue-page space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <AdminPageHeader
            title="Updates"
            subtitle="Publish What's New entries and optional broadcast pushes."
          />
          <Link href="/whats-new" className="tt-admin-queue-btn shrink-0">
            View user page
          </Link>
        </div>

        {error ? <AdminErrorState message={error} /> : null}
        {publishNotice ? (
          <div className="tt-admin-queue-panel px-4 py-3 text-sm" role="status">
            {publishNotice}
          </div>
        ) : null}

        <section className="tt-admin-queue-panel space-y-4 p-4">
          <h2 className="text-base font-semibold text-[var(--tt-text)]">
            {editingId ? "Edit draft" : "New update"}
          </h2>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="block">
              <span className="tt-admin-queue-field-label">Title</span>
              <input
                className={ADMIN_QUEUE_FIELD_INPUT}
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
              />
            </label>
            <div>
              <p className="tt-admin-queue-field-label">Category</p>
              <CustomSelect
                value={form.category}
                onChange={(val) =>
                  setForm({
                    ...form,
                    category: val as PlatformUpdateCategoryId,
                  })
                }
                className="mt-1"
                triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
                options={PLATFORM_UPDATE_CATEGORIES.map((c) => ({
                  value: c,
                  label: PLATFORM_UPDATE_CATEGORY_LABELS[c],
                }))}
              />
            </div>
          </div>
          <label className="block">
            <span className="tt-admin-queue-field-label">Body</span>
            <textarea
              className={`${ADMIN_QUEUE_TEXTAREA_CLASS} min-h-[120px]`}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
            />
          </label>
          <div>
            <p className="tt-admin-queue-field-label">Opens to</p>
            <CustomSelect
              value={form.destination}
              onChange={(val) =>
                setForm({
                  ...form,
                  destination: val as PlatformUpdateDestinationId,
                })
              }
              className="mt-1"
              triggerClassName={ADMIN_QUEUE_SELECT_TRIGGER}
              options={PLATFORM_UPDATE_DESTINATIONS.map((d) => ({
                value: d,
                label: PLATFORM_UPDATE_DESTINATION_LABELS[d],
              }))}
            />
          </div>
          <label className="flex items-center gap-2 text-sm text-[var(--tt-text)]">
            <input
              type="checkbox"
              checked={form.sendPush}
              onChange={(e) => setForm({ ...form, sendPush: e.target.checked })}
            />
            Send push notification to all registered iOS devices
          </label>
          <div className="flex flex-wrap gap-2 border-t border-[color:var(--tt-border-subtle,var(--tt-border))] pt-4">
            <button
              type="button"
              disabled={busy}
              className="tt-admin-queue-btn"
              onClick={() => void saveDraft()}
            >
              Save draft
            </button>
            <button
              type="button"
              disabled={busy}
              className="tt-admin-queue-btn tt-admin-queue-btn--primary"
              onClick={() => setConfirmPublish(true)}
            >
              {form.sendPush ? "Publish & send push" : "Publish now"}
            </button>
            <button type="button" className="tt-admin-queue-btn" onClick={startCreate}>
              Clear
            </button>
          </div>
          {confirmPublish ? (
            <div className="rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] p-3 text-sm">
              <p className="text-[var(--tt-text)]">
                {form.sendPush
                  ? "Publish this update and send a push notification to all TradeTraxs users?"
                  : "Publish this update?"}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="tt-admin-queue-btn tt-admin-queue-btn--primary"
                  disabled={busy}
                  onClick={() => void runPublish()}
                >
                  {form.sendPush ? "Publish & send push" : "Publish"}
                </button>
                <button
                  type="button"
                  className="tt-admin-queue-btn"
                  onClick={() => setConfirmPublish(false)}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : null}
        </section>

        <UpdateSection
          title="Drafts"
          rows={grouped.drafts}
          onEdit={startEdit}
          onDelete={(id) => {
            void (async () => {
              await deleteAdminPlatformUpdate(id)
              if (editingId === id) startCreate()
              await load()
            })()
          }}
        />
        <UpdateSection
          title="Published"
          rows={grouped.published}
          published
          onDelete={(id) => {
            setDeleteTargetId(id)
            setDeleteTargetPublished(true)
          }}
        />

        {!grouped.drafts.length && !grouped.published.length ? (
          <AdminEmptyState
            title="No platform updates yet"
            description="Create a draft above, then publish when ready."
          />
        ) : null}

        {deleteTargetPublished && deleteTargetId ? (
          <div
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
            role="dialog"
            aria-labelledby="delete-update-title"
          >
            <div className="tt-admin-queue-detail__card w-full max-w-md shadow-xl">
              <h3 id="delete-update-title" className="text-lg font-semibold text-[var(--tt-text)]">
                Delete update?
              </h3>
              <p className="mt-2 text-sm text-[var(--tt-text-muted)]">
                This will permanently remove this announcement from What&apos;s New for all users.
              </p>
              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  className="tt-admin-queue-btn"
                  onClick={() => {
                    setDeleteTargetId(null)
                    setDeleteTargetPublished(false)
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                  onClick={() =>
                    void (async () => {
                      const id = deleteTargetId
                      setDeleteTargetId(null)
                      setDeleteTargetPublished(false)
                      try {
                        await deleteAdminPlatformUpdate(id)
                        if (editingId === id) startCreate()
                        await load()
                      } catch (e) {
                        setError(e instanceof Error ? e.message : "Delete failed")
                      }
                    })()
                  }
                >
                  Delete update
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}

function UpdateSection({
  title,
  rows,
  onEdit,
  onDelete,
  published,
}: {
  title: string
  rows: AdminPlatformUpdate[]
  onEdit?: (row: AdminPlatformUpdate) => void
  onDelete?: (id: string) => void | Promise<void>
  published?: boolean
}) {
  if (!rows.length) return null
  return (
    <section className="space-y-3">
      <h2 className="text-base font-semibold text-[var(--tt-text)]">{title}</h2>
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="tt-admin-queue-panel p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold text-[var(--tt-text)]">{row.title}</p>
                <p className="text-xs text-[var(--tt-text-muted)]">
                  {PLATFORM_UPDATE_CATEGORY_LABELS[row.category]} ·{" "}
                  {PLATFORM_UPDATE_DESTINATION_LABELS[row.destination]}
                  {row.sendPush ? " · push" : ""}
                </p>
                {row.publishedAt ? (
                  <p className="text-xs text-[var(--tt-text-muted)]">
                    Published {adminQueueFormatDateTime(row.publishedAt)}
                  </p>
                ) : null}
                {published && row.broadcast && row.sendPush ? (
                  <p className="mt-1 text-xs text-[var(--tt-text-muted)]">
                    Broadcast: {row.broadcast.status} · attempted {row.broadcast.attemptedCount} ·
                    success {row.broadcast.successCount} · failed {row.broadcast.failedCount}
                  </p>
                ) : null}
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-2">
                <AdminStatusBadge tone={published ? "success" : "warning"}>
                  {published ? "published" : "draft"}
                </AdminStatusBadge>
                {onEdit ? (
                  <button type="button" className="tt-admin-queue-btn" onClick={() => onEdit(row)}>
                    Edit
                  </button>
                ) : null}
                {onDelete ? (
                  <button
                    type="button"
                    className="tt-admin-queue-btn tt-admin-queue-btn--danger"
                    aria-label="Delete update"
                    onClick={() => onDelete(row.id)}
                  >
                    Delete
                  </button>
                ) : null}
              </div>
            </div>
            {!published ? (
              <p className="mt-2 line-clamp-3 text-[var(--tt-text-muted)]">{row.body}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  )
}