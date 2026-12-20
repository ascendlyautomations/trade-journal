"use client"

import SettingsAppearancePanel from "@/app/components/settings/SettingsAppearancePanel"
import PresentationProductionShowcase from "./PresentationProductionShowcase"

export default function WebV2DesignPreview() {
  return (
    <div
      className="min-h-dvh bg-[var(--tt-page)] px-4 py-8 md:px-8"
      data-tt-app
      data-tt-desktop-main=""
    >
      <header className="mb-8">
        <p className="tt-v2-section-label">Development only</p>
        <h1 className="tt-v2-display">Web V2 design system</h1>
        <p className="tt-v2-body mt-2 max-w-2xl">
          Production component showcase and role specification. Not available in
          production builds.
        </p>
      </header>
      <div className="mx-auto max-w-5xl space-y-10">
        <section className="space-y-3" data-testid="showcase.appearance-settings">
          <h2 className="tt-v2-section-label">Appearance settings (production panel)</h2>
          <div className="tt-settings-v2-page w-full min-w-0" data-tt-settings-v2>
            <SettingsAppearancePanel />
          </div>
        </section>

        <PresentationProductionShowcase />

        <section className="space-y-3">
          <h2 className="tt-v2-section-label">Token reference (static)</h2>
          <div className="tt-v2-card grid gap-3 p-5 md:grid-cols-2">
            <TokenReferenceRows />
          </div>
        </section>
      </div>
    </div>
  )
}

function TokenReferenceRows() {
  return (
    <>
      <TokenReferenceRow name="--tt-text" />
      <TokenReferenceRow name="--tt-text-secondary" />
      <TokenReferenceRow name="--tt-positive" />
      <TokenReferenceRow name="--tt-negative" />
      <TokenReferenceRow name="--tt-surface" />
      <TokenReferenceRow name="--tt-surface-nested" />
      <TokenReferenceRow name="--tt-border" />
      <TokenReferenceRow name="--tt-text-link" />
    </>
  )
}

function TokenReferenceRow({ name }: { name: string }) {
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <code className="text-[var(--tt-text-muted)]">{name}</code>
      <span
        className="h-6 w-6 rounded border border-[var(--tt-border)]"
        style={{ background: `var(${name})` }}
        aria-hidden
      />
    </div>
  )
}