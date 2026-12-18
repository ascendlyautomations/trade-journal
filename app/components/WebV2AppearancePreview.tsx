"use client"

/** Representative V2 UI sample for appearance settings (shared with dev design-system page). */

export default function WebV2AppearancePreview() {
  return (
    <div className="space-y-6">
      <div className="tt-v2-card space-y-2 p-4">
        <p className="tt-v2-section-label">Navigation</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="rounded-md bg-[var(--tt-selected)] px-2.5 py-1 font-medium text-[var(--tt-text)]">
            Dashboard
          </span>
          <span className="rounded-md px-2.5 py-1 text-[var(--tt-text-muted)]">Trades</span>
          <span className="rounded-md px-2.5 py-1 text-[var(--tt-text-muted)]">Feed</span>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <MetricCard label="Net P&amp;L" value="$12,480" hint="This month" tone="neutral" />
        <MetricCard label="Today" value="+$842" hint="Realized" tone="pos" />
        <MetricCard label="Open risk" value="−$128" hint="Unrealized" tone="neg" />
      </div>

      <div className="tt-v2-card p-4">
        <p className="tt-v2-section-label mb-2">Equity (sample)</p>
        <div
          className="h-28 rounded-md border border-[var(--tt-chart-tooltip-border)]"
          style={{
            background:
              "linear-gradient(180deg, var(--tt-surface-nested) 0%, var(--tt-page) 100%)",
          }}
          aria-hidden
        >
          <p className="sr-only">Sample equity chart</p>
          <div className="flex h-full items-end gap-1 px-3 pb-3">
            {[35, 42, 38, 55, 50, 68, 72].map((h, i) => (
              <div
                key={i}
                className="flex-1 rounded-t-sm"
                style={{
                  height: `${h}%`,
                  backgroundColor:
                    i % 2 === 0 ? "var(--tt-chart-series)" : "var(--tt-chart-series-secondary)",
                  opacity: 0.88,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="tt-v2-btn-primary">
          Primary action
        </button>
        <button type="button" className="tt-v2-btn-secondary">
          Secondary
        </button>
        <button type="button" className="tt-v2-btn-ghost">
          Ghost
        </button>
      </div>

      <div className="tt-v2-card overflow-hidden">
        <table className="w-full text-sm">
          <thead className="border-b border-[var(--tt-border)] bg-[var(--tt-surface-nested)] text-left text-[var(--tt-text-secondary)]">
            <tr>
              <th className="px-3 py-2 font-medium">Symbol</th>
              <th className="px-3 py-2 font-medium">Result</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-[var(--tt-border-subtle)]">
              <td className="px-3 py-2">NQ</td>
              <td className="px-3 py-2 font-medium text-[var(--tt-positive)] tabular-nums">+$420</td>
            </tr>
            <tr>
              <td className="px-3 py-2">ES</td>
              <td className="px-3 py-2 font-medium text-[var(--tt-negative)] tabular-nums">−$180</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

function MetricCard({
  label,
  value,
  hint,
  tone,
}: {
  label: string
  value: string
  hint: string
  tone: "pos" | "neg" | "neutral"
}) {
  const valueClass =
    tone === "pos"
      ? "text-[var(--tt-positive)]"
      : tone === "neg"
        ? "text-[var(--tt-negative)]"
        : "text-[var(--tt-text)]"
  return (
    <div className="tt-v2-card p-3">
      <p className="text-xs font-medium text-[var(--tt-text-tertiary)]">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${valueClass}`}>{value}</p>
      <p className="mt-0.5 text-xs text-[var(--tt-text-muted)]">{hint}</p>
    </div>
  )
}