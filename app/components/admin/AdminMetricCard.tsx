"use client"

export function AdminMetricCard({
  label,
  value,
  hint,
}: {
  label: string
  value: string | number
  hint?: string
}) {
  return (
    <div className="tt-admin-metric-card">
      <p className="tt-admin-metric-card__label">{label}</p>
      <p className="tt-admin-metric-card__value">{value}</p>
      {hint ? <p className="tt-admin-metric-card__hint">{hint}</p> : null}
    </div>
  )
}