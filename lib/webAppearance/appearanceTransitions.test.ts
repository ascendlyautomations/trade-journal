import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { DIAGNOSTIC_PALETTE_V1 } from "./diagnosticPalettes.ts"
import { deriveCustomAppearanceCssVars } from "./deriveTokens.ts"
import { customAppearanceCssVarsForCleanup } from "./customInlineCleanup.ts"
import {
  WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY,
  WEB_APPEARANCE_PREFS_STORAGE_KEY,
} from "./preferences.ts"
import { parseWebAppearancePreferences } from "./validate.ts"
import type { WebAppearanceMode } from "./types.ts"

const APPEARANCES = ["dark", "light", "og", "custom"] as const satisfies readonly WebAppearanceMode[]

function installAppearanceDomHarness() {
  const styles = new Map<string, string>()
  let colorScheme = ""
  const attrs = new Map<string, string>()
  const store = new Map<string, string>()

  const root = {
    classList: { contains: () => false },
    setAttribute: (key: string, value: string) => attrs.set(key, value),
    removeAttribute: (key: string) => attrs.delete(key),
    getAttribute: (key: string) => attrs.get(key) ?? null,
    style: {
      get colorScheme() {
        return colorScheme
      },
      set colorScheme(value: string) {
        colorScheme = value
      },
      setProperty: (key: string, value: string) => styles.set(key, value),
      getPropertyValue: (key: string) => styles.get(key) ?? "",
      removeProperty: (key: string) => {
        styles.delete(key)
        if (key === "color-scheme") colorScheme = ""
        return ""
      },
    },
    dataset: {} as DOMStringMap,
  }

  const meta = {
    content: "",
    setAttribute(key: string, value: string) {
      if (key === "content") this.content = value
    },
  }

  const previous = {
    window: (globalThis as { window?: Window }).window,
    document: (globalThis as { document?: Document }).document,
    localStorage: (globalThis as { localStorage?: Storage }).localStorage,
  }

  ;(globalThis as { window: Window }).window = {
    location: { pathname: "/dashboard" },
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
      removeItem: (key: string) => store.delete(key),
    },
    dispatchEvent: () => true,
  } as unknown as Window

  ;(globalThis as { document: Document }).document = {
    documentElement: root,
    querySelector: () => meta,
  } as unknown as Document

  ;(globalThis as { localStorage: Storage }).localStorage = window.localStorage

  return {
    root,
    styles,
    meta,
    store,
    restore() {
      if (previous.window === undefined) delete (globalThis as { window?: Window }).window
      else (globalThis as { window?: Window }).window = previous.window
      if (previous.document === undefined) delete (globalThis as { document?: Document }).document
      else (globalThis as { document?: Document }).document = previous.document
      if (previous.localStorage === undefined) {
        delete (globalThis as { localStorage?: Storage }).localStorage
      } else {
        ;(globalThis as { localStorage?: Storage }).localStorage = previous.localStorage
      }
    },
  }
}

async function loadWebAppearanceApi() {
  return import("../webAppearance.ts")
}

function prefsForMode(mode: WebAppearanceMode) {
  return parseWebAppearancePreferences({
    version: 1,
    mode,
    custom: { basePreset: "dark", tokens: { ...DIAGNOSTIC_PALETTE_V1 } },
    activeSavedPresetId: null,
  })
}

function writePrefsToStore(
  store: Map<string, string>,
  prefs: ReturnType<typeof prefsForMode>,
) {
  store.set(WEB_APPEARANCE_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  store.set("tt-web-appearance", prefs.mode)
  if (prefs.mode === "custom") {
    const derived = deriveCustomAppearanceCssVars(
      prefs.custom.tokens,
      prefs.custom.basePreset,
    )
    store.set(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY, JSON.stringify(derived))
  } else {
    store.delete(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY)
  }
}

function expectNoStaleCustomInline(styles: Map<string, string>, mode: WebAppearanceMode) {
  const cleanupKeys = Object.keys(
    customAppearanceCssVarsForCleanup(prefsForMode("custom")),
  )
  for (const key of cleanupKeys) {
    if (key === "colorScheme") {
      assert.equal(styles.has("color-scheme"), false, `stale color-scheme after ${mode}`)
      continue
    }
    assert.equal(
      styles.get(key) ?? "",
      "",
      `stale inline ${key} after switching to ${mode}`,
    )
  }
}

describe("appearance transition lifecycle", () => {
  for (const from of APPEARANCES) {
    for (const to of APPEARANCES) {
      if (from === to) continue
      it(`clears custom inline tokens when switching ${from} → ${to}`, async () => {
        const harness = installAppearanceDomHarness()
        try {
          const { applyWebAppearanceForPath, writeWebAppearancePreferencesLocal } =
            await loadWebAppearanceApi()

          const fromPrefs = prefsForMode(from)
          writePrefsToStore(harness.store, fromPrefs)
          applyWebAppearanceForPath("/dashboard")

          if (from === "custom") {
            assert.equal(harness.styles.get("--tt-page"), DIAGNOSTIC_PALETTE_V1.page)
          }

          const toPrefs = prefsForMode(to)
          writeWebAppearancePreferencesLocal(toPrefs)
          applyWebAppearanceForPath("/dashboard")

          assert.equal(harness.root.getAttribute("data-tt-appearance"), to)

          if (to === "custom") {
            assert.equal(harness.styles.get("--tt-page"), DIAGNOSTIC_PALETTE_V1.page)
            assert.equal(harness.styles.get("--tt-positive"), DIAGNOSTIC_PALETTE_V1.positive)
          } else {
            expectNoStaleCustomInline(harness.styles, to)
            if (from === "custom") {
              assert.equal(
                harness.store.get(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY),
                undefined,
                "derived cache removed after leaving custom",
              )
            }
          }
        } finally {
          harness.restore()
        }
      })
    }
  }

  it("matches fresh-load token state after custom → standard switch (no refresh)", async () => {
    const harness = installAppearanceDomHarness()
    try {
      const { applyWebAppearanceForPath, writeWebAppearancePreferencesLocal } =
        await loadWebAppearanceApi()

      for (const mode of ["dark", "light", "og"] as const) {
        harness.styles.clear()
        harness.root.removeAttribute("data-tt-appearance")
        harness.store.clear()

        writePrefsToStore(harness.store, prefsForMode("custom"))
        applyWebAppearanceForPath("/dashboard")
        writeWebAppearancePreferencesLocal(prefsForMode(mode))
        applyWebAppearanceForPath("/dashboard")

        const switchedInline = harness.styles.get("--tt-page") ?? ""

        harness.styles.clear()
        writePrefsToStore(harness.store, prefsForMode(mode))
        applyWebAppearanceForPath("/dashboard")
        const freshInline = harness.styles.get("--tt-page") ?? ""

        assert.equal(switchedInline, freshInline, `${mode}: switch vs fresh-load inline`)
        assert.equal(switchedInline, "", `${mode}: standard mode must not keep inline --tt-page`)
      }
    } finally {
      harness.restore()
    }
  })

  it("writeWebAppearance clears stale custom vars even when derived cache is already gone", async () => {
    const harness = installAppearanceDomHarness()
    try {
      const { writeWebAppearance } = await loadWebAppearanceApi()

      writePrefsToStore(harness.store, prefsForMode("custom"))
      const derived = deriveCustomAppearanceCssVars(
        DIAGNOSTIC_PALETTE_V1,
        "dark",
      )
      for (const [key, value] of Object.entries(derived)) {
        if (key === "colorScheme") harness.root.style.colorScheme = value
        else harness.root.style.setProperty(key, value)
      }
      harness.root.setAttribute("data-tt-appearance", "custom")
      harness.store.delete(WEB_APPEARANCE_DERIVED_VARS_STORAGE_KEY)

      writeWebAppearance("dark")

      expectNoStaleCustomInline(harness.styles, "dark")
      assert.equal(harness.root.getAttribute("data-tt-appearance"), "dark")
    } finally {
      harness.restore()
    }
  })
})