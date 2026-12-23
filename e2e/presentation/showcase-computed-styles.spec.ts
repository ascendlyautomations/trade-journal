import { test, expect, type Page } from "@playwright/test"
import path from "node:path"
import { deriveCustomAppearanceCssVars } from "../../lib/webAppearance/deriveTokens.ts"
import { diagnosticPaletteById } from "../../lib/webAppearance/diagnosticPalettes.ts"
import { defaultCustomPalette } from "../../lib/webAppearance/customPalette.ts"

const SCREENSHOT_DIR = path.join(
  process.cwd(),
  "docs/audit/screenshots/presentation-showcase",
)

const DIAGNOSTIC_DERIVED = {
  "diagnostic-v1": deriveCustomAppearanceCssVars(
    diagnosticPaletteById("diagnostic-v1"),
    "dark",
  ),
  "diagnostic-v2": deriveCustomAppearanceCssVars(
    diagnosticPaletteById("diagnostic-v2"),
    "dark",
  ),
} as const

type AppearanceCase =
  | { kind: "mode"; mode: "dark" | "light" | "og" }
  | { kind: "diagnostic"; id: keyof typeof DIAGNOSTIC_DERIVED }

const CASES: AppearanceCase[] = [
  { kind: "mode", mode: "dark" },
  { kind: "mode", mode: "light" },
  { kind: "mode", mode: "og" },
  { kind: "diagnostic", id: "diagnostic-v1" },
  { kind: "diagnostic", id: "diagnostic-v2" },
]

async function applyAppearance(page: Page, appearanceCase: AppearanceCase) {
  await page.goto("/dev/web-v2-design-system", { waitUntil: "domcontentloaded" })
  await page.getByTestId("presentation.role-spec").waitFor({ timeout: 60_000 })

  const customKeys = [
    ...new Set([
      ...Object.keys(DIAGNOSTIC_DERIVED["diagnostic-v1"]),
      ...Object.keys(DIAGNOSTIC_DERIVED["diagnostic-v2"]),
    ]),
  ]

  const payload =
    appearanceCase.kind === "mode"
      ? { kind: "mode" as const, mode: appearanceCase.mode, customKeys }
      : {
          kind: "diagnostic" as const,
          derived: DIAGNOSTIC_DERIVED[appearanceCase.id],
          customKeys,
        }

  await page.evaluate((data) => {
    const root = document.documentElement
    for (const key of data.customKeys) {
      if (key === "colorScheme") root.style.removeProperty("color-scheme")
      else root.style.removeProperty(key)
    }

    if (data.kind === "mode") {
      root.setAttribute("data-tt-appearance", data.mode)
      window.dispatchEvent(new Event("tt-appearance-change"))
      return
    }

    for (const [key, value] of Object.entries(data.derived)) {
      if (key === "colorScheme") {
        root.style.colorScheme = value === "light" ? "light" : "dark"
      } else {
        root.style.setProperty(key, value)
      }
    }
    root.setAttribute("data-tt-appearance", "custom")
    window.dispatchEvent(new Event("tt-appearance-change"))
  }, payload)
}

async function tokenColor(page: Page, cssVar: string): Promise<string> {
  return page.evaluate((varName) => {
    const probe = document.createElement("span")
    probe.style.color =
      varName === "--tt-text-link"
        ? "var(--tt-text-link, var(--tt-accent))"
        : `var(${varName})`
    probe.style.position = "absolute"
    document.body.appendChild(probe)
    const resolved = getComputedStyle(probe).color
    probe.remove()
    return resolved
  }, cssVar)
}

async function tokenColorInControlsHost(
  page: Page,
  cssVar: string,
): Promise<string> {
  return page.getByTestId("showcase.controls").evaluate((host, varName) => {
    const probe = document.createElement("span")
    probe.style.color =
      varName === "--color-accent-foreground"
        ? "var(--color-accent-foreground)"
        : `var(${varName})`
    host.appendChild(probe)
    const resolved = getComputedStyle(probe).color
    probe.remove()
    return resolved
  }, cssVar)
}

async function tokenBackgroundOnElement(
  locator: ReturnType<Page["locator"]>,
  cssVar: string,
): Promise<string> {
  return locator.evaluate((host, varName) => {
    const probe = document.createElement("span")
    probe.style.backgroundColor =
      varName === "--tt-accent-fill"
        ? "var(--tt-accent-fill, var(--tt-accent))"
        : `var(${varName})`
    host.appendChild(probe)
    const resolved = getComputedStyle(probe).backgroundColor
    probe.remove()
    return resolved
  }, cssVar)
}

async function tokenColorOnElement(
  locator: ReturnType<Page["locator"]>,
  cssVar: string,
): Promise<string> {
  return locator.evaluate((host, varName) => {
    const probe = document.createElement("span")
    probe.style.color = `var(${varName})`
    host.appendChild(probe)
    const resolved = getComputedStyle(probe).color
    probe.remove()
    return resolved
  }, cssVar)
}

async function tokenBackground(page: Page, cssVar: string): Promise<string> {
  return page.evaluate((varName) => {
    const probe = document.createElement("span")
    probe.style.backgroundColor = `var(${varName})`
    probe.style.position = "absolute"
    document.body.appendChild(probe)
    const resolved = getComputedStyle(probe).backgroundColor
    probe.remove()
    return resolved
  }, cssVar)
}

async function effectiveOpacity(
  locator: ReturnType<Page["locator"]>,
): Promise<number> {
  return locator.evaluate((el) => {
    let product = 1
    let node: Element | null = el
    while (node) {
      const parsed = Number.parseFloat(getComputedStyle(node).opacity)
      if (Number.isFinite(parsed)) product *= parsed
      node = node.parentElement
    }
    return product
  })
}

function parseRgb(color: string): [number, number, number] | null {
  const match = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/)
  if (!match) return null
  return [Number(match[1]), Number(match[2]), Number(match[3])]
}

function expectRgbClose(
  actual: string,
  expected: string,
  label: string,
  maxDelta = 4,
) {
  const a = parseRgb(actual)
  const e = parseRgb(expected)
  expect(a && e, `${label} — parseable rgb`).toBeTruthy()
  for (let i = 0; i < 3; i++) {
    expect(Math.abs(a![i] - e![i]), `${label} channel ${i}`).toBeLessThanOrEqual(
      maxDelta,
    )
  }
}

async function expectColorRole(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  cssVar: string,
  label: string,
) {
  const expected = await tokenColor(page, cssVar)
  const actual = await locator.evaluate((el) => getComputedStyle(el).color)
  expect(actual, label).toBe(expected)
}

async function expectSurfaceBackground(
  locator: ReturnType<Page["locator"]>,
  cssVar: "--tt-surface" | "--tt-surface-nested" | "--tt-page",
  label: string,
) {
  const expected = await tokenBackgroundOnElement(locator, cssVar)
  const actual = await locator.evaluate((el) => getComputedStyle(el).backgroundColor)
  expectRgbClose(actual, expected, label, 12)
}

async function expectTransparentStructuralSurface(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  label: string,
) {
  const actual = await locator.evaluate((el) => getComputedStyle(el).backgroundColor)
  const surface = await tokenBackground(page, "--tt-surface")
  if (!/rgba?\(\s*0,\s*0,\s*0,\s*0\s*\)/.test(actual)) {
    const pageBg = await tokenBackground(page, "--tt-page")
    expect(actual, `${label} not primary surface`).not.toBe(surface)
    expectRgbClose(actual, pageBg, `${label} matches page or inherits`, 12)
  }
}

async function assertSurfaceHierarchyFixtures(page: Page) {
  await page.getByTestId("showcase.surface-families").scrollIntoViewIfNeeded()

  await expectSurfaceBackground(
    page.getByTestId("showcase.trades").locator(".tt-trades-v2-trade-card").first(),
    "--tt-surface",
    "trades list card",
  )
  await expectSurfaceBackground(
    page.getByTestId("presentation.explore.primary-panel"),
    "--tt-surface",
    "explore panel",
  )
  await expectSurfaceBackground(
    page.getByTestId("presentation.settings.primary-card"),
    "--tt-surface",
    "settings card",
  )
  await expectSurfaceBackground(
    page.getByTestId("showcase.psychology").getByTestId("psychologyCoach.summary"),
    "--tt-surface",
    "psychology summary card",
  )
  await expectSurfaceBackground(
    page.getByTestId("presentation.card-with-legacy-bg"),
    "--tt-surface",
    "AppCard with legacy bg utility",
  )
  await expectSurfaceBackground(
    page.getByTestId("presentation.nested-in-legacy-parent"),
    "--tt-surface-nested",
    "nested tile inside AppCard",
  )
  await expectTransparentStructuralSurface(
    page,
    page.getByTestId("presentation.dashboard.transparent-stack"),
    "dashboard layout stack",
  )
  await expectSurfaceBackground(
    page
      .getByTestId("showcase.feed.surface-ref")
      .locator(":is(.tt-feed-v2-social-card, .tt-feed-v2-trade-card)")
      .first(),
    "--tt-surface",
    "feed post card",
  )
}

async function expectTextActionContrast(
  page: Page,
  locator: ReturnType<Page["locator"]>,
) {
  const actual = await locator.evaluate((el) => getComputedStyle(el).color)
  const primary = await tokenColor(page, "--tt-text")
  const secondary = await tokenColor(page, "--tt-text-secondary")
  expect(actual, "text action distinct from body text").not.toBe(primary)
  expect(actual, "text action distinct from secondary labels").not.toBe(secondary)
}

function caseSlug(c: AppearanceCase): string {
  return c.kind === "mode" ? c.mode : c.id
}

test("no hydration error when custom appearance prefs exist", async ({ page }) => {
  const tokens = defaultCustomPalette("dark")
  tokens.page = "#1a2030"
  tokens.surface = "#243048"
  tokens.accent = "#6b9cff"
  await page.addInitScript((prefsJson) => {
    localStorage.setItem("tt-web-appearance-prefs", prefsJson)
    localStorage.setItem("tt-web-appearance", "custom")
  }, JSON.stringify({
    version: 1,
    mode: "custom",
    custom: { basePreset: "dark", tokens },
    savedCustomPresets: [],
    activeSavedPresetId: null,
  }))

  const hydrationIssues: string[] = []
  page.on("console", (msg) => {
    const text = msg.text()
    if (
      /hydration|did not match|Hydration failed|server rendered HTML/i.test(
        text,
      )
    ) {
      hydrationIssues.push(text)
    }
  })

  await page.goto("/dev/web-v2-design-system", { waitUntil: "networkidle" })
  await page.getByTestId("showcase.appearance-settings").waitFor({ timeout: 60_000 })
  expect(hydrationIssues, "console hydration errors").toEqual([])
})

for (const appearanceCase of CASES) {
  const slug = caseSlug(appearanceCase)

  test(`presentation roles — ${slug}`, async ({ page }) => {
    await applyAppearance(page, appearanceCase)

    await expectColorRole(
      page,
      page.getByTestId("presentation-spec-heading-section").getByTestId(
        "presentation.heading.section-heading",
      ),
      "--tt-text",
      "section heading",
    )
    await expectColorRole(
      page,
      page.getByTestId("presentation-spec-metric").getByTestId(
        "presentation.metric-label",
      ),
      "--tt-text-secondary",
      "metric label",
    )
    await expectColorRole(
      page,
      page
        .getByTestId("presentation-spec-financial-positive")
        .getByTestId("presentation.financial.financial-positive"),
      "--tt-positive",
      "financial positive",
    )
    await expectColorRole(
      page,
      page
        .getByTestId("presentation-spec-financial-missing")
        .getByTestId("presentation.financial.financial-missing"),
      "--tt-text-muted",
      "financial missing",
    )
    await expectColorRole(
      page,
      page.getByTestId("presentation-spec-body").locator("[data-tt-pres-role=body]"),
      "--tt-text-secondary",
      "supporting body",
    )
    await expectColorRole(
      page,
      page.getByTestId("presentation-spec-meta").locator("[data-tt-pres-role=meta]"),
      "--tt-text-tertiary",
      "metadata meta",
    )

    const textAction = page.getByTestId("presentation-spec-text-action").getByTestId(
      "presentation.text-action",
    )
    if (appearanceCase.kind === "mode" && appearanceCase.mode === "dark") {
      await expectColorRole(page, textAction, "--tt-text-link", "text action")
    } else {
      await expectTextActionContrast(page, textAction)
    }

    const opacityHeading = page
      .getByTestId("presentation-spec-opacity-heading")
      .getByTestId("presentation.heading.subsection-heading")
    expect(
      await effectiveOpacity(opacityHeading),
      "heading not faded by ancestor opacity",
    ).toBeGreaterThan(0.95)
    const opacityDecorator = page.getByTestId("presentation-spec-opacity-decorator")
    expect(await effectiveOpacity(opacityDecorator)).toBeLessThan(0.5)

    await page.getByTestId("showcase.controls").scrollIntoViewIfNeeded()
    const primaryBtn = page.getByTestId("showcase.button-primary")
    const primaryBg = await primaryBtn.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    const primaryFg = await primaryBtn.evaluate((el) => getComputedStyle(el).color)
    expect(primaryBg).not.toBe(await tokenBackground(page, "--tt-surface"))
    expect(primaryBg, "primary button has visible fill").not.toMatch(
      /rgba?\(0,\s*0,\s*0,\s*0\)/,
    )
    expect(
      await effectiveOpacity(primaryBtn),
      "primary button not faded by ancestor opacity",
    ).toBeGreaterThan(0.98)
    expectRgbClose(
      primaryFg,
      await tokenColorInControlsHost(page, "--tt-on-accent"),
      "primary button on-accent foreground",
    )
    expectRgbClose(
      primaryBg,
      await tokenBackground(page, "--tt-accent"),
      "primary button background matches --tt-accent",
      8,
    )
    const accentTokenBg = await tokenBackground(page, "--tt-accent")
    const accentFillTokenBg = await tokenBackground(page, "--tt-accent-fill")
    expectRgbClose(
      accentTokenBg,
      accentFillTokenBg,
      "html --tt-accent and --tt-accent-fill resolve identically",
      4,
    )

    await page.getByTestId("appearance.preview").scrollIntoViewIfNeeded()
    const appearancePrimary = page.getByTestId("appearance.preview.button-primary")
    const appearancePrimaryBg = await appearancePrimary.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    if (appearanceCase.kind === "mode") {
      expectRgbClose(
        primaryBg,
        appearancePrimaryBg,
        "showcase vs appearance preview primary background",
        8,
      )
    } else if (appearanceCase.id === "diagnostic-v2") {
      expectRgbClose(
        primaryBg,
        await tokenBackgroundOnElement(primaryBtn, "--tt-accent"),
        "showcase primary accent background",
        12,
      )
      expectRgbClose(
        appearancePrimaryBg,
        await tokenBackgroundOnElement(appearancePrimary, "--tt-accent"),
        "appearance preview primary accent background",
        12,
      )
    } else {
      const rgb = parseRgb(primaryBg)
      expect(rgb, "diagnostic v1 primary fill").toBeTruthy()
      expect(Math.max(rgb![0], rgb![1], rgb![2])).toBeLessThan(48)
    }

    const secondaryBtn = page.getByTestId("showcase.button-secondary")
    const secondaryBg = await secondaryBtn.evaluate(
      (el) => getComputedStyle(el).backgroundColor,
    )
    const secondaryFg = await secondaryBtn.evaluate((el) => getComputedStyle(el).color)
    const secondaryBorder = await secondaryBtn.evaluate(
      (el) => getComputedStyle(el).borderTopColor,
    )
    expectRgbClose(
      secondaryBorder,
      await tokenColorOnElement(secondaryBtn, "--tt-border"),
      "secondary button border",
      2,
    )
    expectRgbClose(
      secondaryBg,
      await tokenBackgroundOnElement(secondaryBtn, "--tt-surface-raised"),
      "secondary button surface background",
      8,
    )
    expectRgbClose(
      secondaryFg,
      await tokenColorOnElement(secondaryBtn, "--tt-text"),
      "secondary button foreground",
      8,
    )

    await expectSurfaceBackground(
      page.getByTestId("presentation-spec-outer-card"),
      "--tt-surface",
      "AppCard standalone surface",
    )
    await expectSurfaceBackground(
      page.getByTestId("presentation-spec-nested"),
      "--tt-surface-nested",
      "AppCard nested surface",
    )

    await page.getByTestId("showcase.dashboard.hero").scrollIntoViewIfNeeded()
    await expectSurfaceBackground(
      page.getByTestId("showcase.dashboard.hero").locator(".tt-dash-v2-equity-card"),
      "--tt-surface",
      "dashboard hero equity card",
    )
    await expectSurfaceBackground(
      page.getByTestId("showcase.dashboard.hero").locator(".tt-dash-v2-perf-card"),
      "--tt-surface",
      "dashboard hero performance card",
    )
    const perfPrimaryTile = page
      .getByTestId("showcase.dashboard.hero")
      .locator(".tt-dash-v2-perf-card > div.grid > div")
      .first()
    await expectSurfaceBackground(
      perfPrimaryTile,
      "--tt-surface-nested",
      "performance overview metric tile",
    )
    await expectSurfaceBackground(
      page.getByTestId("presentation.dashboard.legacy-standalone-card"),
      "--tt-surface",
      "legacy glass standalone dashboard card",
    )
    await expectSurfaceBackground(
      page.getByTestId("presentation.dashboard.legacy-nested-tile"),
      "--tt-surface-nested",
      "legacy glass nested dashboard tile",
    )

    await assertSurfaceHierarchyFixtures(page)

    const profitFactor = page.getByTestId("dashboard.profit-factor-value")
    const heroHost = page.getByTestId("showcase.dashboard.hero")
    const profitFactorColor = await profitFactor.evaluate((el) => getComputedStyle(el).color)
    expectRgbClose(
      profitFactorColor,
      await tokenColorOnElement(heroHost, "--tt-text"),
      "profit factor statistic",
      4,
    )
    const positiveToken = await tokenColor(page, "--tt-positive")
    expect(profitFactorColor, "profit factor not signed financial positive").not.toBe(
      positiveToken,
    )

    await page.getByTestId("showcase.feed").scrollIntoViewIfNeeded()
    const feedCaption = page
      .getByTestId("showcase.feed")
      .locator(".tt-feed-v2-trade-caption")
      .first()
    if (await feedCaption.count()) {
      await expectColorRole(page, feedCaption, "--tt-text", "feed trade caption")
    }

    await page.getByTestId("appearance.preview").scrollIntoViewIfNeeded()
    await expectColorRole(
      page,
      page
        .getByTestId("appearance.preview")
        .getByTestId("presentation.financial.financial-positive")
        .first(),
      "--tt-positive",
      "appearance preview positive P/L",
    )

    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, `showcase-${slug}.png`),
      fullPage: false,
    })
  })
}

test.describe("surface hierarchy — mobile width", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  for (const appearanceCase of CASES) {
    const slug = caseSlug(appearanceCase)

    test(`mobile surfaces — ${slug}`, async ({ page }) => {
      await applyAppearance(page, appearanceCase)
      await page.getByTestId("showcase.mobile-shell").scrollIntoViewIfNeeded()
      await expectSurfaceBackground(
        page.getByTestId("presentation.mobile.page-shell"),
        "--tt-page",
        "mobile page shell (390px)",
      )
      await expectSurfaceBackground(
        page.getByTestId("presentation.mobile.primary-card"),
        "--tt-surface",
        "mobile primary card (390px)",
      )
    })
  }
})