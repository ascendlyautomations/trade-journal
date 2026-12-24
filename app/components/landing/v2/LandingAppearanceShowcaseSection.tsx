"use client"

import AppearanceShowcasePreview from "@/app/components/AppearanceShowcasePreview"
import "@/app/components/appearanceShowcasePreview.css"
import {
  LANDING_REVEAL_FROM,
  LANDING_REVEAL_TO,
  LANDING_REVEAL_TRANSITION,
  useLandingReveal,
} from "@/lib/landingPageUi"
import { APPEARANCE_GALLERY_OPTIONS } from "@/lib/webAppearance/builtinAppearanceOptions"
import {
  applyCssVarsToElement,
  clearAppliedCssVars,
} from "@/lib/webAppearance/deriveTokens"
import { PRESET_DERIVED_APPEARANCE_VARS } from "@/lib/webAppearance/presetDerivedSnapshots"
import type { WebAppearancePreset } from "@/lib/webAppearance/types"
import { useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react"

const MARKETING_PRESET_IDS: WebAppearancePreset[] = [
  "dark",
  "light",
  "og",
  "rosewood",
  "evergreen",
  "mocha",
  "sandstone",
]

const PRESET_LABELS = new Map(
  APPEARANCE_GALLERY_OPTIONS.map((o) => [o.id, o.label] as const)
)

export default function LandingAppearanceShowcaseSection() {
  const { ref, visible } = useLandingReveal()
  const [preset, setPreset] = useState<WebAppearancePreset>("dark")
  const previewRef = useRef<HTMLDivElement>(null)

  const vars = useMemo(
    () => PRESET_DERIVED_APPEARANCE_VARS[preset],
    [preset]
  )

  useLayoutEffect(() => {
    const el = previewRef.current
    if (!el) return
    applyCssVarsToElement(el, vars)
    return () => clearAppliedCssVars(el, vars)
  }, [vars])

  return (
    <section
      id="appearance"
      className="tt-section tt-section--appearance scroll-mt-24"
      aria-labelledby="appearance-heading"
    >
      <div
        ref={ref as RefObject<HTMLDivElement>}
        className={`tt-section-inner tt-appearance-layout ${LANDING_REVEAL_TRANSITION} transition-all duration-500 ${
          visible ? LANDING_REVEAL_TO : LANDING_REVEAL_FROM
        }`}
      >
        <div className="tt-appearance-copy">
          <p className="tt-section-eyebrow">Personalization</p>
          <h2 id="appearance-heading" className="tt-section-title">
            Your trading platform. Your style.
          </h2>
          <p className="tt-section-lede">
            Seven built-in appearances plus custom palettes you name and save. Dashboard, journal,
            and analytics pick up your colors instantly — on web and iOS.
          </p>

          <div
            className="tt-appearance-preset-grid"
            role="tablist"
            aria-label="Built-in appearance presets"
          >
            {MARKETING_PRESET_IDS.map((id) => {
              const selected = preset === id
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  className={`tt-appearance-preset-btn${selected ? " tt-appearance-preset-btn--active" : ""}`}
                  onClick={() => setPreset(id)}
                >
                  {PRESET_LABELS.get(id) ?? id}
                </button>
              )
            })}
          </div>

          <p className="tt-appearance-custom-note">
            In Settings, mix your own eight-color palette, preview it live, and save up to three
            custom themes — without affecting how other traders see TradeTraxs.
          </p>
        </div>

        <div className="tt-appearance-preview-outer">
          <div ref={previewRef} className="tt-appearance-preview-frame">
            <AppearanceShowcasePreview />
          </div>
        </div>
      </div>
    </section>
  )
}