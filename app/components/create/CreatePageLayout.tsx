"use client"

import type { ReactNode } from "react"
import { useRouter } from "next/navigation"
import IntentPrefetchLink from "@/lib/IntentPrefetchLink"
import { ChevronLeft } from "lucide-react"

export type CreatePageLayoutProps = {
  title: string
  subtitle?: string
  backHref?: string
  onBack?: () => void
  primaryLabel: string
  onPrimary: () => void
  primaryDisabled?: boolean
  primaryBusy?: boolean
  secondaryLabel?: string
  onSecondary?: () => void
  preview?: ReactNode
  children: ReactNode
}

export default function CreatePageLayout({
  title,
  subtitle,
  backHref,
  onBack,
  primaryLabel,
  onPrimary,
  primaryDisabled = false,
  primaryBusy = false,
  secondaryLabel = "Cancel",
  onSecondary,
  preview,
  children,
}: CreatePageLayoutProps) {
  const router = useRouter()

  function handleBack() {
    if (onBack) {
      onBack()
      return
    }
    if (backHref) {
      router.push(backHref)
      return
    }
    router.back()
  }

  function handleSecondary() {
    if (onSecondary) {
      onSecondary()
      return
    }
    handleBack()
  }

  const primaryButtonLabel = primaryBusy ? "Working…" : primaryLabel

  const shellMaxWidth = preview ? "max-w-[1600px]" : "max-w-3xl"

  return (
    <div
      data-tt-create-v2
      data-tt-create-page
      data-tt-create-flow
      className="flex min-h-[calc(100dvh-var(--app-header-offset))] flex-col"
    >
      <div
        className={`mx-auto flex min-h-0 w-full min-w-0 flex-1 flex-col max-md:max-w-none max-md:px-0 md:px-6 md:pb-[max(1.5rem,var(--safe-area-bottom))] md:pt-4 xl:px-8 2xl:px-12 sm:pt-6 ${shellMaxWidth}`}
      >
        {/* Desktop / tablet header */}
        <header className="hidden shrink-0 flex-col gap-4 border-b border-[color:var(--tt-border)] pb-4 sm:flex-row sm:items-start sm:justify-between md:flex md:gap-4 md:pb-4">
          <div className="flex min-w-0 items-start gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="tt-v2-btn-secondary mt-0.5 inline-flex h-[var(--tt-control-height)] min-w-[var(--tt-control-height)] shrink-0 items-center justify-center gap-1 px-2.5"
              aria-label="Go back"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Back</span>
            </button>
            <div className="min-w-0">
              <h1 className="tt-create-v2-page-heading">{title}</h1>
              {subtitle ? (
                <p className="tt-create-v2-page-subtitle mt-1 text-sm">{subtitle}</p>
              ) : null}
            </div>
          </div>

          <div className="flex shrink-0 flex-col-reverse gap-2 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleSecondary}
              disabled={primaryBusy}
              className="tt-v2-btn-secondary h-[var(--tt-control-height)] min-w-[5.5rem] px-4 text-sm font-medium disabled:opacity-50"
            >
              {secondaryLabel}
            </button>
            <button
              type="button"
              onClick={onPrimary}
              disabled={primaryDisabled || primaryBusy}
              className="tt-v2-btn-primary h-[var(--tt-control-height)] min-w-[7rem] px-4 text-sm font-semibold disabled:opacity-55"
            >
              {primaryButtonLabel}
            </button>
          </div>
        </header>

        <div
          className={
            preview
              ? "tt-create-mobile-scroll mt-6 grid flex-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,360px)] lg:items-start md:mt-6 max-md:mt-0 max-md:px-3 max-md:pt-2 max-md:pb-[calc(var(--app-tab-bar-offset,0px)+4.75rem)]"
              : "tt-create-mobile-scroll mt-6 flex-1 md:mt-6 max-md:mt-0 max-md:px-3 max-md:pt-2 max-md:pb-[calc(var(--app-tab-bar-offset,0px)+4.75rem)]"
          }
        >
          <div className="tt-create-page-panel tt-create-v2-panel min-w-0 p-4 sm:p-6">
            {children}
          </div>
          {preview ? (
            <aside className="tt-create-page-preview lg:sticky lg:top-[calc(var(--app-header-offset)+1rem)]">
              <div className="rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)] p-4 sm:p-5">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
                  Preview
                </p>
                {preview}
              </div>
            </aside>
          ) : null}
        </div>

        <p className="tt-create-page-footer-link mt-6 hidden text-center text-xs text-[color:var(--tt-text-muted)] md:block">
          Need full trade journaling?{" "}
          <IntentPrefetchLink
            href="/app"
            className="underline-offset-2 hover:underline"
          >
            Add Trade
          </IntentPrefetchLink>
        </p>
      </div>

      {/* Phone: bottom publish bar (navbar holds title + back). */}
      <div
        className="tt-create-mobile-publish-bar tt-mobile-web-form-submit hidden max-md:block"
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
