import type { WebAppearanceMode } from "./types.ts"

export type BuiltinAppearanceOption = {
  id: WebAppearanceMode
  label: string
  badge?: string
}

/** Settings theme gallery order (8 cards — 4×2 on desktop). */
export const APPEARANCE_GALLERY_OPTIONS: BuiltinAppearanceOption[] = [
  { id: "dark", label: "Dark", badge: "Default" },
  { id: "light", label: "Light" },
  { id: "og", label: "TradeTraxs OG" },
  { id: "rosewood", label: "Rosewood" },
  { id: "evergreen", label: "Evergreen" },
  { id: "mocha", label: "Mocha" },
  { id: "sandstone", label: "Sandstone" },
  { id: "custom", label: "Custom" },
]