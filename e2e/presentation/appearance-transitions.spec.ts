import { test, expect } from "@playwright/test"
import {
  applyAppearanceMode,
  CUSTOM_CLEANUP_KEYS,
  DIAGNOSTIC_DERIVED,
  gotoPresentationShowcase,
  resolvedHtmlBackground,
  resolvedTokenOnShowcaseCard,
  readRootInlineVar,
  type AppearanceMode,
} from "./appearanceHelpers.ts"

const MODES: AppearanceMode[] = ["dark", "light", "og", "custom"]

for (const from of MODES) {
  for (const to of MODES) {
    if (from === to) continue
    test(`appearance transition ${from} → ${to} matches fresh destination`, async ({
      page,
    }) => {
      await gotoPresentationShowcase(page)

      await applyAppearanceMode(page, from)
      if (from === "custom") {
        expect(await readRootInlineVar(page, "--tt-page")).toBe(
          DIAGNOSTIC_DERIVED["--tt-page"],
        )
      }

      await applyAppearanceMode(page, to)

      const appearance = await page.evaluate(() =>
        document.documentElement.getAttribute("data-tt-appearance"),
      )
      expect(appearance).toBe(to)

      if (to !== "custom") {
        for (const key of CUSTOM_CLEANUP_KEYS) {
          if (key === "colorScheme") continue
          expect(await readRootInlineVar(page, key)).toBe("")
        }
      } else {
        expect(await readRootInlineVar(page, "--tt-page")).toBe(
          DIAGNOSTIC_DERIVED["--tt-page"],
        )
      }

      const afterSwitchPage = await resolvedTokenOnShowcaseCard(page, "--tt-page")
      const afterSwitchBg = await resolvedHtmlBackground(page)

      await page.reload({ waitUntil: "domcontentloaded" })
      await gotoPresentationShowcase(page)
      await applyAppearanceMode(page, to)

      expect(await resolvedTokenOnShowcaseCard(page, "--tt-page")).toBe(afterSwitchPage)
      expect(await resolvedHtmlBackground(page)).toBe(afterSwitchBg)
    })
  }
}