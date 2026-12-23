import type { Page } from "@playwright/test"
import { deriveCustomAppearanceCssVars } from "../../lib/webAppearance/deriveTokens.ts"
import { diagnosticPaletteById } from "../../lib/webAppearance/diagnosticPalettes.ts"
import { WEB_APPEARANCE_PREFS_STORAGE_KEY } from "../../lib/webAppearance/preferences.ts"

export const DIAGNOSTIC_DERIVED = deriveCustomAppearanceCssVars(
  diagnosticPaletteById("diagnostic-v1"),
  "dark",
)

export const CUSTOM_CLEANUP_KEYS = Object.keys(DIAGNOSTIC_DERIVED)

type ShowcaseGotoOptions = {
  /** Wait for hydrated Settings appearance controls (clicks call `writeWebAppearance`). */
  waitForSettingsReady?: boolean
}

export async function gotoPresentationShowcase(
  page: Page,
  options?: ShowcaseGotoOptions,
) {
  await page.goto("/dev/web-v2-design-system", { waitUntil: "load" })
  await page.getByTestId("presentation.role-spec").waitFor({ timeout: 60_000 })
  await page
    .getByTestId("presentation-test-bridge-host")
    .waitFor({ state: "attached", timeout: 60_000 })
  if (options?.waitForSettingsReady) {
    await page.locator('[data-appearance-settings-ready="true"]').waitFor({
      timeout: 60_000,
    })
  }
}

export type AppearanceMode = "dark" | "light" | "og" | "custom"

/** Applies appearance through the dev bridge when present; otherwise uses inlined lifecycle. */
export async function applyAppearanceMode(page: Page, mode: AppearanceMode) {
  await page.evaluate(
    ({ next, derived, cleanupKeys }) => {
      const root = document.documentElement
      const applyVars = (vars: Record<string, string>) => {
        for (const [key, value] of Object.entries(vars)) {
          if (key === "colorScheme") {
            root.style.colorScheme = value === "light" ? "light" : "dark"
          } else {
            root.style.setProperty(key, value)
          }
        }
      }
      const clearVars = () => {
        for (const key of cleanupKeys) {
          if (key === "colorScheme") root.style.removeProperty("color-scheme")
          else root.style.removeProperty(key)
        }
      }

      const writePrefs = (modeValue: string, customTokens?: Record<string, string>) => {
        const raw = localStorage.getItem("tt-web-appearance-prefs")
        const base = raw
          ? JSON.parse(raw)
          : {
              version: 1,
              mode: "dark",
              custom: {
                basePreset: "dark",
                tokens: {
                  page: "#0d1117",
                  surface: "#222a34",
                  accent: "#4ec4e0",
                  text: "#f0f3f6",
                  textSecondary: "#c0cad6",
                  border: "#3a4654",
                  positive: "#3ddc97",
                  negative: "#ff7b72",
                },
              },
            }
        base.mode = modeValue
        if (customTokens) {
          base.custom.tokens = { ...base.custom.tokens, ...customTokens }
        }
        localStorage.setItem("tt-web-appearance-prefs", JSON.stringify(base))
        localStorage.setItem("tt-web-appearance", modeValue)
        if (modeValue === "custom") {
          localStorage.setItem(
            "tt-web-appearance-custom-derived",
            JSON.stringify(derived),
          )
        } else {
          localStorage.removeItem("tt-web-appearance-custom-derived")
        }
      }

      const bridge = window.__ttPresentationTest
      if (next === "custom") {
        writePrefs("custom", {
          page: derived["--tt-page"],
          surface: derived["--tt-surface"],
          accent: derived["--tt-accent"],
          text: derived["--tt-text"],
          textSecondary: derived["--tt-text-secondary"],
          border: derived["--tt-border"],
          positive: derived["--tt-positive"],
          negative: derived["--tt-negative"],
        })
        if (bridge) {
          bridge.applyDiagnosticPalette("diagnostic-v1")
          return
        }
        clearVars()
        applyVars(derived)
        root.setAttribute("data-tt-appearance", "custom")
      } else {
        writePrefs(next)
        if (bridge) {
          bridge.applyMode(next)
          return
        }
        clearVars()
        root.setAttribute("data-tt-appearance", next)
      }
      window.dispatchEvent(new Event("tt-appearance-change"))
    },
    {
      next: mode,
      derived: DIAGNOSTIC_DERIVED,
      cleanupKeys: CUSTOM_CLEANUP_KEYS,
    },
  )

  await page.waitForFunction(
    (expected) =>
      document.documentElement.getAttribute("data-tt-appearance") === expected,
    mode,
    { timeout: 15_000 },
  )
}

export async function readRootInlineVar(page: Page, prop: string) {
  return page.evaluate((name) => document.documentElement.style.getPropertyValue(name), prop)
}

export async function applyCustomPrefsFromEvaluate(
  page: Page,
  prefs: Record<string, unknown>,
  derived: Record<string, string>,
) {
  await page.evaluate(
    ({ prefsJson, derivedVars, cleanupKeys }) => {
      const root = document.documentElement
      const clearVars = () => {
        for (const key of cleanupKeys) {
          if (key === "colorScheme") root.style.removeProperty("color-scheme")
          else root.style.removeProperty(key)
        }
      }
      localStorage.setItem("tt-web-appearance-prefs", prefsJson)
      localStorage.setItem("tt-web-appearance", "custom")
      localStorage.setItem(
        "tt-web-appearance-custom-derived",
        JSON.stringify(derivedVars),
      )
      const bridge = window.__ttPresentationTest
      if (bridge) {
        bridge.applyMode("custom")
        return
      }
      clearVars()
      for (const [key, value] of Object.entries(derivedVars)) {
        if (key === "colorScheme") {
          root.style.colorScheme = value === "light" ? "light" : "dark"
        } else {
          root.style.setProperty(key, value)
        }
      }
      root.setAttribute("data-tt-appearance", "custom")
      window.dispatchEvent(new Event("tt-appearance-change"))
    },
    {
      prefsJson: JSON.stringify(prefs),
      derivedVars: derived,
      cleanupKeys: CUSTOM_CLEANUP_KEYS,
    },
  )
  await page.waitForFunction(
    () => document.documentElement.getAttribute("data-tt-appearance") === "custom",
    undefined,
    { timeout: 15_000 },
  )
}

export async function readStoredCustomPage(page: Page) {
  return page.evaluate((prefsKey) => {
    const raw = localStorage.getItem(prefsKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { custom?: { tokens?: { page?: string } } }
    return parsed.custom?.tokens?.page ?? null
  }, WEB_APPEARANCE_PREFS_STORAGE_KEY)
}

export async function resolvedTokenOnShowcaseCard(
  page: Page,
  token: "--tt-page" | "--tt-text" | "--tt-surface",
) {
  return page.getByTestId("presentation.role-spec").evaluate((host, varName) => {
    const probe = document.createElement("span")
    probe.style.backgroundColor = `var(${varName})`
    host.appendChild(probe)
    const resolved = getComputedStyle(probe).backgroundColor
    probe.remove()
    return resolved
  }, token)
}

export async function resolvedHtmlBackground(page: Page) {
  return page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
}