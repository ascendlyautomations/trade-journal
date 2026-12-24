"use client"

import { useLayoutEffect, useRef, type ReactNode } from "react"
import {
  applyCssVarsToElement,
  clearAppliedCssVars,
} from "@/lib/webAppearance/deriveTokens"
import { PRESET_DERIVED_APPEARANCE_VARS } from "@/lib/webAppearance/presetDerivedSnapshots"
import type { WebAppearancePreset } from "@/lib/webAppearance/types"

type Props = {
  preset: WebAppearancePreset
  children: ReactNode
  className?: string
}

/** Isolated appearance tokens for marketing embeds — does not touch document or user prefs. */
export default function MarketingAppearanceScope({
  preset,
  children,
  className = "",
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const vars = PRESET_DERIVED_APPEARANCE_VARS[preset]

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    applyCssVarsToElement(el, vars)
    return () => clearAppliedCssVars(el, vars)
  }, [vars])

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  )
}