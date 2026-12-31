import { formatAdminMetricInteger } from "@/lib/adminDashboardChart"

export function AdminDashboardMetric({
  label,
  value,
  hint,
  loading = false,
}: {
  label: string
  value: number | null
  hint?: string
  loading?: boolean
}) {
  return (
    <div
      className={`tt-admin-dash-metric${loading ? " tt-admin-dash-metric--loading" : ""}`}
    >
      <p className="tt-admin-dash-metric__label">{label}</p>
      <p className="tt-admin-dash-metric__value">
        {loading ? "…" : value == null ? "—" : formatAdminMetricInteger(value)}
      </p>
      {hint ? <p className="tt-admin-dash-metric__hint">{hint}</p> : null}
    </div>
  )
}