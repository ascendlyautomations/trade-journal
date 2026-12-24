"use client"

import "@/app/components/feed/feedV2Canvas.css"
import { useLayoutEffect, useRef, type ReactNode } from "react"
import {
  applyCssVarsToElement,
  clearAppliedCssVars,
} from "@/lib/webAppearance/deriveTokens"
import { PRESET_DERIVED_APPEARANCE_VARS } from "@/lib/webAppearance/presetDerivedSnapshots"
import type { WebAppearancePreset } from "@/lib/webAppearance/types"

type Props = {
  children: ReactNode
  className?: string
  /** Inherits parent appearance vars when false. */
  applyAppearance?: boolean
  preset?: WebAppearancePreset
}

/** Feed V2 scope for marketing embeds. */
export default function MarketingFeedPreviewScope({
  children,
  className = "",
  applyAppearance = true,
  preset = "dark",
}: Props) {
  const ref = useRef<HTMLDivElement>(null)
  const vars = PRESET_DERIVED_APPEARANCE_VARS[preset]

  useLayoutEffect(() => {
    if (!applyAppearance) return
    const el = ref.current
    if (!el) return
    applyCssVarsToElement(el, vars)
    return () => clearAppliedCssVars(el, vars)
  }, [vars, applyAppearance])

  return (
    <div
      ref={ref}
      data-tt-feed-v2=""
      className={`tt-feed-v2-marketing-scope ${className}`.trim()}
    >
      {children}
    </div>
  )
}