"use client"

import { APPEARANCE_GALLERY_OPTIONS } from "@/lib/webAppearance/builtinAppearanceOptions"
import type { WebAppearancePreset } from "@/lib/webAppearance/types"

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

type Props = {
  preset: WebAppearancePreset
  onPresetChange: (preset: WebAppearancePreset) => void
}

export default function LandingHeroAppearanceStrip({ preset, onPresetChange }: Props) {
  return (
    <div className="tt-hero-appearance-strip">
      <p className="tt-hero-appearance-strip-label">Make it yours</p>
      <div className="tt-hero-appearance-strip-presets" role="tablist" aria-label="Appearance presets">
        {MARKETING_PRESET_IDS.map((id) => {
          const selected = preset === id
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={selected}
              className={`tt-hero-appearance-chip${selected ? " tt-hero-appearance-chip--active" : ""}`}
              onClick={() => onPresetChange(id)}
            >
              {PRESET_LABELS.get(id) ?? id}
            </button>
          )
        })}
      </div>
      <p className="tt-hero-appearance-strip-note">
        Seven built-in themes plus custom palettes you save in Settings.
      </p>
    </div>
  )
}