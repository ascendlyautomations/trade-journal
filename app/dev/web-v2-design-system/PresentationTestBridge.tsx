"use client"

import { useLayoutEffect } from "react"
import {
  WEB_APPEARANCE_CHANGE_EVENT,
  applyWebAppearanceForPath,
  writeWebAppearance,
  writeWebAppearancePreferencesLocal,
  readWebAppearancePreferences,
} from "@/lib/webAppearance"
import { deriveCustomAppearanceCssVars } from "@/lib/webAppearance/deriveTokens"
import {
  diagnosticPaletteById,
  type DiagnosticPaletteId,
} from "@/lib/webAppearance/diagnosticPalettes"
import type { WebAppearanceMode } from "@/lib/webAppearance/types"

export type PresentationTestBridgeApi = {
  applyMode: (mode: WebAppearanceMode) => void
  applyDiagnosticPalette: (id: DiagnosticPaletteId) => void
  /** Same entry point as Settings and profile dropdown theme picks. */
  writeWebAppearance: (mode: WebAppearanceMode) => void
  resolveTokenColor: (cssVar: string) => string
  resolveTokenBackground: (cssVar: string) => string
}

declare global {
  interface Window {
    __ttPresentationTest?: PresentationTestBridgeApi
    __ttPresentationTestInitError?: string
  }
}

function resolveCssVarAs(
  prop: "color" | "backgroundColor",
  cssVar: string,
): string {
  const probe = document.createElement("span")
  probe.style[prop] = `var(${cssVar})`
  probe.style.position = "absolute"
  probe.style.opacity = "0"
  probe.style.pointerEvents = "none"
  document.body.appendChild(probe)
  const resolved = getComputedStyle(probe)[prop]
  probe.remove()
  return resolved
}

function installPresentationTestBridge(): void {
  const api: PresentationTestBridgeApi = {
    applyMode(mode) {
      const prefs = readWebAppearancePreferences()
      writeWebAppearancePreferencesLocal({ ...prefs, mode })
      applyWebAppearanceForPath(window.location.pathname)
      window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
    },
    writeWebAppearance(mode) {
      writeWebAppearance(mode)
    },
    applyDiagnosticPalette(id) {
      const prefs = readWebAppearancePreferences()
      const tokens = diagnosticPaletteById(id)
      writeWebAppearancePreferencesLocal({
        ...prefs,
        mode: "custom",
        custom: { basePreset: "dark", tokens },
      })
      deriveCustomAppearanceCssVars(tokens, "dark")
      applyWebAppearanceForPath(window.location.pathname)
      window.dispatchEvent(new Event(WEB_APPEARANCE_CHANGE_EVENT))
    },
    resolveTokenColor(cssVar) {
      return resolveCssVarAs("color", cssVar)
    },
    resolveTokenBackground(cssVar) {
      return resolveCssVarAs("backgroundColor", cssVar)
    },
  }

  window.__ttPresentationTest = api
  document.documentElement.dataset.ttPresentationTestBridge = "ready"
}

if (typeof window !== "undefined") {
  try {
    installPresentationTestBridge()
  } catch (error) {
    window.__ttPresentationTestInitError = String(error)
  }
}

/** Dev-only hooks for Playwright computed-style verification. */
export default function PresentationTestBridge() {
  useLayoutEffect(() => {
    try {
      installPresentationTestBridge()
    } catch (error) {
      window.__ttPresentationTestInitError = String(error)
    }
    return () => {
      delete window.__ttPresentationTest
      delete window.__ttPresentationTestInitError
      delete document.documentElement.dataset.ttPresentationTestBridge
    }
  }, [])

  return (
    <span
      data-testid="presentation-test-bridge-host"
      hidden
      aria-hidden
    />
  )
}