"use client"

import { useEffect, useRef } from "react"
import WebV2AppearancePreview from "@/app/components/WebV2AppearancePreview"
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
      className={`min-w-0 rounded-xl border border-border bg-[var(--tt-page)] ${
        compact ? "p-3" : "p-4"
      } ${className}`}
      data-testid="appearance.preview"
      data-tt-appearance-preview=""
      data-tt-app=""
    >
      <p className={`tt-v2-section-label ${compact ? "mb-2" : "mb-3"}`}>Preview</p>
      <WebV2AppearancePreview />
    </div>
  )
}