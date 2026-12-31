export const ADMIN_QUEUE_SELECT_TRIGGER =
  "flex w-full min-w-0 cursor-pointer items-center justify-between rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] px-3 py-2 text-left text-sm text-[var(--tt-text)]"

export const ADMIN_QUEUE_TEXTAREA_CLASS =
  "mt-1 w-full rounded-md border border-[color:var(--tt-border-subtle,var(--tt-border))] bg-[var(--tt-surface-nested)] p-2 text-sm text-[var(--tt-text)] placeholder:text-[var(--tt-text-muted)]"

export function adminQueuePreviewText(text: string | null | undefined, max = 120): string {
  const t = (text || "").replace(/\s+/g, " ").trim()
  if (!t) return "—"
  return t.length > max ? `${t.slice(0, max)}…` : t
}

export function adminQueueFormatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
}

export function adminQueueFormatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString(undefined, { dateStyle: "medium" })
}