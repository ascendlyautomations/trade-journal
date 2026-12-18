"use client"

import AppearanceSettingsSection from "@/app/components/AppearanceSettingsSection"

export default function WebV2DesignPreview() {
  return (
    <div
      className="min-h-dvh bg-[var(--tt-page)] px-4 py-8 md:px-8"
      data-tt-desktop-main=""
    >
      <header className="mb-8">
        <p className="tt-v2-section-label">Development only</p>
        <h1 className="tt-v2-display">Web V2 design system</h1>
        <p className="tt-v2-body mt-2 max-w-2xl">
          Static preview for Light, Dark, TradeTraxs OG, and Custom. Switch
          appearance below or in Settings → Appearance.
        </p>
      </header>
      <div className="mx-auto max-w-5xl space-y-10">
        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Appearance</h2>
          <div className="tt-v2-card p-4">
            <AppearanceSettingsSection />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Typography</h2>
          <div className="tt-v2-card space-y-2 p-5">
            <p className="tt-v2-display">Display — Net P&amp;L overview</p>
            <p className="tt-v2-title">Section title</p>
            <p className="tt-v2-body">
              Body copy for insights, descriptions, and supporting context.
            </p>
            <p className="tt-v2-metric">$12,480.55</p>
            <p>
              <span className="tt-v2-metric-delta--pos">+$842.10</span>
              {" · "}
              <span className="tt-v2-metric-delta--neg">−$128.40</span>
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Surfaces</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <div className="tt-v2-card p-4">Primary card</div>
            <div className="rounded-lg border border-[var(--tt-border)] bg-[var(--tt-surface-nested)] p-4">
              Nested surface
            </div>
            <div className="rounded-lg border border-[var(--tt-border)] bg-[var(--tt-surface-raised)] p-4 shadow-[var(--tt-shadow-elevated)]">
              Elevated surface
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Controls</h2>
          <div className="tt-v2-card flex flex-wrap items-center gap-3 p-5">
            <button type="button" className="tt-v2-btn-primary">
              Primary
            </button>
            <button type="button" className="tt-v2-btn-secondary">
              Secondary
            </button>
            <button type="button" className="tt-v2-btn-ghost">
              Ghost
            </button>
            <input
              className="tt-v2-input max-w-xs"
              placeholder="Search trades…"
              aria-label="Example search"
            />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Financial semantics</h2>
          <div className="tt-v2-card grid gap-2 p-5 md:grid-cols-3">
            <MetricCard label="Win rate" value="62.4%" hint="Positive trend" tone="pos" />
            <MetricCard label="Max drawdown" value="−4.8%" hint="Risk context" tone="neg" />
            <MetricCard label="Trades" value="128" hint="Neutral count" tone="neutral" />
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Table sample</h2>
          <div className="tt-v2-card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="border-b border-[var(--tt-border)] bg-[var(--tt-surface-nested)] text-left text-[var(--tt-text-secondary)]">
                <tr>
                  <th className="px-4 py-2 font-medium">Symbol</th>
                  <th className="px-4 py-2 font-medium">P&amp;L</th>
                  <th className="px-4 py-2 font-medium">R</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-[var(--tt-border-subtle)]">
                  <td className="px-4 py-2.5">NQ</td>
                  <td className="px-4 py-2.5 font-medium text-[var(--tt-positive)] tabular-nums">
                    +$420
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">1.4</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5">ES</td>
                  <td className="px-4 py-2.5 font-medium text-[var(--tt-negative)] tabular-nums">
                    −$180
                  </td>
                  <td className="px-4 py-2.5 tabular-nums">−0.6</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Categorical analytics</h2>
          <div className="tt-v2-card grid gap-3 p-5 md:grid-cols-2">
            <div>
              <p className="mb-2 text-[length:var(--tt-font-caption)] text-[var(--tt-text-muted)]">
                Session swatches (fill) + labels
              </p>
              <ul className="space-y-1.5 text-[length:var(--tt-font-caption)]">
                <li className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: "var(--tt-cat-session-london)" }}
                  />
                  <span className="tt-cat-session-london-label">London</span>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: "var(--tt-cat-session-asia)" }}
                  />
                  <span className="tt-cat-session-asia-label">Asia</span>
                </li>
                <li className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ background: "var(--tt-cat-session-ny-am)" }}
                  />
                  <span className="tt-cat-session-ny-am-label">NY AM</span>
                </li>
              </ul>
            </div>
            <div>
              <p className="mb-2 text-[length:var(--tt-font-caption)] text-[var(--tt-text-muted)]">
                Direction labels + badges
              </p>
              <div className="flex flex-wrap gap-2">
                <span className="tt-cat-long-badge rounded-md px-2 py-1 text-[length:var(--tt-font-caption)] font-semibold">
                  Long
                </span>
                <span className="tt-cat-short-badge rounded-md px-2 py-1 text-[length:var(--tt-font-caption)] font-semibold">
                  Short
                </span>
              </div>
              <p className="mt-3 text-[length:var(--tt-font-caption)] text-[var(--tt-text-muted)]">
                P/L metrics use <code className="text-[var(--tt-text)]">--tt-positive</code> /{" "}
                <code className="text-[var(--tt-text)]">--tt-negative</code> only.
              </p>
            </div>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Chart tokens (static)</h2>
          <div className="tt-v2-card p-5">
            <div
              className="h-32 rounded-md border border-[var(--tt-chart-tooltip-border)]"
              style={{
                background:
                  "linear-gradient(180deg, var(--tt-surface-nested) 0%, var(--tt-page) 100%)",
              }}
              aria-hidden
            >
              <div className="flex h-full items-end gap-1 px-3 pb-3">
                {[40, 55, 48, 70, 62, 80, 74].map((h, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-sm"
                    style={{
                      height: `${h}%`,
                      backgroundColor:
                        i % 2 === 0
                          ? "var(--tt-chart-series)"
                          : "var(--tt-chart-series-secondary)",
                      opacity: 0.85,
                    }}
                  />
                ))}
              </div>
            </div>
            <p className="mt-2 text-[length:var(--tt-font-caption)] text-[var(--tt-text-muted)]">
              Uses --tt-chart-* tokens; dashboard charts migrate in IMP-02.
            </p>
          </div>
        </section>

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">States</h2>
          <div className="grid gap-3 md:grid-cols-3">
            <div
              className="flex h-24 w-full animate-pulse rounded-md bg-[var(--tt-surface-hover)]"
              aria-hidden
            />
            <EmptyState />
            <div className="tt-v2-card border-[var(--tt-negative-soft)] p-4 text-sm text-[var(--tt-text-secondary)]">
              Error — Unable to load sample data.
            </div>
          </div>
        </section>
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
    <div className="rounded-lg border border-[var(--tt-border-subtle)] bg-[var(--tt-surface-nested)] p-3">
      <p className="text-xs font-medium text-[var(--tt-text-tertiary)]">{label}</p>
      <p className={`mt-1 text-lg font-semibold tabular-nums ${valueClass}`}>{value}</p>
      <p className="mt-0.5 text-xs text-[var(--tt-text-tertiary)]">{hint}</p>
    </div>
  )
}

function EmptyState() {
  return (
    <div className="tt-v2-card flex flex-col items-center justify-center p-6 text-center">
      <p className="text-sm font-medium text-[var(--tt-text)]">Empty state</p>
      <p className="mt-1 text-sm text-[var(--tt-text-muted)]">
        Illustrative placeholder copy.
      </p>
    </div>
  )
}