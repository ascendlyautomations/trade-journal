"use client"

import {
  WEB_APPEARANCE_CHANGE_EVENT,
  writeWebAppearancePreferencesLocal,
  readWebAppearancePreferences,
} from "@/lib/webAppearance"
import type { WebAppearanceMode } from "@/lib/webAppearance/types"
import { diagnosticPaletteById } from "@/lib/webAppearance/diagnosticPalettes"

import { WEB_APPEARANCE_MODES } from "@/lib/webAppearance/types.ts"

const MODES: WebAppearanceMode[] = [...WEB_APPEARANCE_MODES]

export default function PresentationDiagnosticToolbar() {
  return (
    <div className="flex flex-wrap gap-2" data-testid="presentation-diagnostic-toolbar">
      {MODES.map((mode) => (
        <button
          key={mode}
          type="button"
          className="tt-v2-btn-secondary px-3 py-1.5 text-xs capitalize"
          onClick={() => {
            const prefs = readWebAppearancePreferences()
            writeWebAppearancePreferencesLocal({ ...prefs, mode })
            window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
          }}
        >
          {mode}
        </button>
      ))}
      <button
        type="button"
        className="tt-v2-btn-secondary px-3 py-1.5 text-xs"
        onClick={() => applyDiagnostic("diagnostic-v1")}
      >
        Diagnostic v1
      </button>
      <button
        type="button"
        className="tt-v2-btn-secondary px-3 py-1.5 text-xs"
        onClick={() => applyDiagnostic("diagnostic-v2")}
      >
        Diagnostic v2
      </button>
    </div>
  )
}

function applyDiagnostic(id: "diagnostic-v1" | "diagnostic-v2") {
  const prefs = readWebAppearancePreferences()
  writeWebAppearancePreferencesLocal({
    ...prefs,
    mode: "custom",
    custom: { basePreset: "dark", tokens: diagnosticPaletteById(id) },
  })
  window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
}