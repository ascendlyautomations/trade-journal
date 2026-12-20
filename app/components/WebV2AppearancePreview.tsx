"use client"

import Button from "@/app/components/ui/Button"
import MetricCell from "@/app/components/presentation/MetricCell"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import { formatCurrency } from "@/lib/formatCurrency"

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
          <span className="rounded-md px-2.5 py-1 text-[var(--tt-text-secondary)]">
            Trades
          </span>
          <span className="rounded-md px-2.5 py-1 text-[var(--tt-text-secondary)]">
            Feed
          </span>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <MetricCell
          label="Net P&amp;L"
          financialValue={12_480}
          formatFinancial={formatCurrency}
          supportingText="This month"
        />
        <MetricCell
          label="Today"
          financialValue={842}
          formatFinancial={formatCurrency}
          supportingText="Realized"
        />
        <MetricCell
          label="Open risk"
          financialValue={-128}
          formatFinancial={formatCurrency}
          supportingText="Unrealized"
        />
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
                    i % 2 === 0
                      ? "var(--tt-chart-series)"
                      : "var(--tt-chart-series-secondary)",
                  opacity: 0.88,
                }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button variant="primary" data-testid="appearance.preview.button-primary">
          Primary action
        </Button>
        <Button variant="secondary" data-testid="appearance.preview.button-secondary">
          Secondary
        </Button>
        <Button variant="ghost">Ghost</Button>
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
              <td className="px-3 py-2 tabular-nums">
                <SignedFinancialText value={420} format={formatCurrency} />
              </td>
            </tr>
            <tr>
              <td className="px-3 py-2">ES</td>
              <td className="px-3 py-2 tabular-nums">
                <SignedFinancialText value={-180} format={formatCurrency} />
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}