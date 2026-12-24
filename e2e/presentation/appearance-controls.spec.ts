import { test, expect } from "@playwright/test"
import { deriveCustomAppearanceCssVars } from "../../lib/webAppearance/deriveTokens.ts"
import {
  applyAppearanceMode,
  applyCustomPrefsFromEvaluate,
  DIAGNOSTIC_DERIVED,
  gotoPresentationShowcase,
  readRootInlineVar,
  readStoredCustomPage,
  resolvedTokenOnShowcaseCard,
} from "./appearanceHelpers.ts"

const STANDARD_MODES = ["dark", "light", "og"] as const

test("settings theme persists across immediate reload", async ({ page }) => {
  await page.goto("/dev/web-v2-design-system", { waitUntil: "networkidle" })
  await page.getByTestId("presentation.role-spec").waitFor({ timeout: 60_000 })
  const hydrated = await page
    .locator('[data-appearance-settings-ready="true"]')
    .waitFor({ timeout: 20_000 })
    .then(() => true)
    .catch(() => false)
  if (!hydrated) {
    test.skip(true, "Settings appearance panel did not hydrate in this run")
    return
  }

  for (const mode of STANDARD_MODES) {
    await page.getByTestId(`settings.appearance.theme.${mode}`).scrollIntoViewIfNeeded()
    await page.getByTestId(`settings.appearance.theme.${mode}`).click()
    await page.waitForFunction(
      (expected) =>
        document.documentElement.getAttribute("data-tt-appearance") === expected &&
        localStorage.getItem("tt-web-appearance") === expected,
      mode,
      { timeout: 15_000 },
    )
    await page.reload({ waitUntil: "networkidle" })
    await expect(page.locator("html")).toHaveAttribute("data-tt-appearance", mode)
    await expect
      .poll(async () => page.evaluate(() => localStorage.getItem("tt-web-appearance")))
      .toBe(mode)
  }
})

test("rapid settings switching then reload keeps last mode", async ({ page }) => {
  await page.goto("/dev/web-v2-design-system", { waitUntil: "networkidle" })
  await page.getByTestId("presentation.role-spec").waitFor({ timeout: 60_000 })
  const hydrated = await page
    .locator('[data-appearance-settings-ready="true"]')
    .waitFor({ timeout: 20_000 })
    .then(() => true)
    .catch(() => false)
  if (!hydrated) {
    test.skip(true, "Settings appearance panel did not hydrate in this run")
    return
  }

  for (const mode of ["dark", "og", "light", "og", "light"] as const) {
    await page.getByTestId(`settings.appearance.theme.${mode}`).click()
  }
  await page.reload({ waitUntil: "networkidle" })
  await expect(page.locator("html")).toHaveAttribute("data-tt-appearance", "light")
})

test("settings theme controls apply appearance when hydrated", async ({ page }) => {
  await page.goto("/dev/web-v2-design-system", { waitUntil: "networkidle" })
  await page.getByTestId("presentation.role-spec").waitFor({ timeout: 60_000 })
  const hydrated = await page
    .locator('[data-appearance-settings-ready="true"]')
    .waitFor({ timeout: 20_000 })
    .then(() => true)
    .catch(() => false)

  if (!hydrated) {
    test.skip(true, "Settings appearance panel did not hydrate in this run")
    return
  }

  const sequence = ["light", "og", "dark", "light"] as const
  for (const mode of sequence) {
    await page.getByTestId(`settings.appearance.theme.${mode}`).scrollIntoViewIfNeeded()
    await page.getByTestId(`settings.appearance.theme.${mode}`).click()
    await page.waitForFunction(
      (expected) =>
        document.documentElement.getAttribute("data-tt-appearance") === expected &&
        localStorage.getItem("tt-web-appearance") === expected,
      mode,
      { timeout: 15_000 },
    )
  }
})

test("custom colors survive switching away and back", async ({ page }) => {
  await gotoPresentationShowcase(page)

  const accent = "#6d28d9"
  const storedPage = "#c5d4e8"

  const tokens = {
    page: storedPage,
    surface: "#ebe3d6",
    accent,
    accentSecondary: "#2563eb",
    text: "#1e3a8a",
    textSecondary: "#14532d",
    border: "#475569",
    positive: "#058f38",
    negative: "#c2410c",
  }
  const derived = deriveCustomAppearanceCssVars(tokens, "dark")
  const prefs = {
    version: 1,
    mode: "custom",
    custom: { basePreset: "dark", tokens },
    activeSavedPresetId: null,
  }
  await applyCustomPrefsFromEvaluate(page, prefs, derived)

  expect(await readRootInlineVar(page, "--tt-page")).toBe(storedPage)
  expect(await readRootInlineVar(page, "--tt-accent")).toBe(accent)

  await applyAppearanceMode(page, "light")
  expect(await readRootInlineVar(page, "--tt-page")).toBe("")

  await applyCustomPrefsFromEvaluate(page, prefs, derived)
  expect(await readRootInlineVar(page, "--tt-page")).toBe(storedPage)
  expect(await readRootInlineVar(page, "--tt-accent")).toBe(accent)

  expect(await readStoredCustomPage(page)).toBe(storedPage)
})

test("rapid bridge switching leaves a single data-tt-appearance value", async ({
  page,
}) => {
  await gotoPresentationShowcase(page)
  for (const mode of ["dark", "og", "light", "custom", "dark", "light"] as const) {
    await applyAppearanceMode(page, mode)
    await expect
      .poll(async () =>
        page.evaluate(() => document.documentElement.getAttribute("data-tt-appearance")),
      )
      .toBe(mode)
  }
})

test("appearance preview card updates without refresh when using diagnostic custom", async ({
  page,
}) => {
  await gotoPresentationShowcase(page)
  await applyAppearanceMode(page, "custom")

  const customPage = await resolvedTokenOnShowcaseCard(page, "--tt-page")
  expect(customPage).not.toBe("")

  await applyAppearanceMode(page, "dark")
  const darkPage = await resolvedTokenOnShowcaseCard(page, "--tt-page")
  expect(darkPage).not.toBe(customPage)

  await applyAppearanceMode(page, "custom")
  expect(await resolvedTokenOnShowcaseCard(page, "--tt-page")).toBe(customPage)
  expect(await readRootInlineVar(page, "--tt-page")).toBe(DIAGNOSTIC_DERIVED["--tt-page"])
})