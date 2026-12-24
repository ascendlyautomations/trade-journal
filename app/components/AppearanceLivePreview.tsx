"use client"

import { useEffect, useRef } from "react"
import AppearanceShowcasePreview from "@/app/components/AppearanceShowcasePreview"
import {
  applyCssVarsToElement,
  clearAppliedCssVars,
  type DerivedAppearanceCssVars,
} from "@/lib/webAppearance/deriveTokens.ts"

type Props = {
  /** When set, preview uses draft custom tokens instead of the live document theme. */
  overrideVars?: DerivedAppearanceCssVars | null
  className?: string
  /** Tighter padding for settings appearance layout */
  compact?: boolean
}

export default function AppearanceLivePreview({
  overrideVars,
  className = "",
  compact = false,
}: Props) {
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!overrideVars) return
    const el = rootRef.current
    if (!el) return
    applyCssVarsToElement(el, overrideVars)
    return () => clearAppliedCssVars(el, overrideVars)
  }, [overrideVars])

  return (
    <div
      ref={rootRef}
      className={`min-w-0 rounded-xl border border-[color:var(--tt-border)] bg-[color:var(--tt-page)] ${
        compact ? "p-3" : "p-4"
      } ${className}`}
      data-testid="appearance.preview"
      data-tt-appearance-preview=""
    >
      <p
        className={`text-[0.6875rem] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)] ${
          compact ? "mb-2" : "mb-3"
        }`}
      >
        Live preview
      </p>
      <AppearanceShowcasePreview />
    </div>
  )
}