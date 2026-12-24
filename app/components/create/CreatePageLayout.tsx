"use client"

import type { ReactNode } from "react"

export type CreatePageLayoutProps = {
  primaryLabel: string
  onPrimary: () => void
  primaryDisabled?: boolean
  primaryBusy?: boolean
  preview?: ReactNode
  children: ReactNode
  /** When false, children render without the bordered editor panel (full-width composers). */
  panel?: boolean
}

export default function CreatePageLayout({
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  primaryBusy = false,
  preview,
  children,
  panel = false,
}: CreatePageLayoutProps) {
  const primaryButtonLabel = primaryBusy ? "Working…" : primaryLabel

  const stackGap = "gap-[var(--tt-create-v2-stack-gap,0.5rem)]"

  return (
    <div
      data-tt-create-v2
      data-tt-create-page
      data-tt-create-flow
      className="flex min-h-[calc(100dvh-var(--app-header-offset))] flex-col"
    >
      <div
        className={`mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col max-w-[1600px] max-lg:max-w-none max-lg:px-0 lg:px-6 lg:pb-[max(1rem,var(--safe-area-bottom))] lg:pt-[var(--tt-create-v2-stack-gap,0.5rem)] xl:px-8 2xl:px-12`}
      >
        <div className={`hidden shrink-0 items-center justify-end lg:flex ${stackGap}`}>
          <button
            type="button"
            onClick={onPrimary}
            disabled={primaryDisabled || primaryBusy}
            className="tt-v2-btn-primary h-[var(--tt-control-height)] min-w-[7rem] px-4 text-sm font-semibold disabled:opacity-55"
          >
            {primaryButtonLabel}
          </button>
        </div>

        <div
          className={
            preview
              ? `tt-create-mobile-scroll grid flex-1 ${stackGap} lg:grid-cols-[minmax(0,1fr)_minmax(260px,360px)] lg:items-start max-lg:px-3 max-lg:pt-2 max-lg:pb-[calc(var(--app-tab-bar-offset,0px)+4.75rem)]`
              : `tt-create-mobile-scroll flex-1 ${stackGap} max-lg:px-3 max-lg:pt-2 max-lg:pb-[calc(var(--app-tab-bar-offset,0px)+4.75rem)]`
          }
        >
          <div
            className={
              panel
                ? "tt-create-page-panel tt-create-v2-panel min-w-0 p-3 sm:p-4"
                : "min-w-0"
            }
          >
            {children}
          </div>
          {preview ? (
            <aside className="tt-create-page-preview min-w-0 lg:sticky lg:top-[calc(var(--app-header-offset)+0.5rem)]">
              <div className="rounded-[var(--tt-radius-lg)] border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-3 sm:p-4">
                {preview}
              </div>
            </aside>
          ) : null}
        </div>
      </div>

      <div
        className="tt-create-mobile-publish-bar tt-mobile-web-form-submit hidden max-lg:block"
        role="group"
        aria-label={`${primaryLabel} actions`}
      >
        <button
          type="button"
          onClick={onPrimary}
          disabled={primaryDisabled || primaryBusy}
          className="tt-v2-btn-primary h-11 w-full rounded-[14px] text-base font-semibold disabled:opacity-55"
        >
          {primaryButtonLabel}
        </button>
      </div>
    </div>
  )
}