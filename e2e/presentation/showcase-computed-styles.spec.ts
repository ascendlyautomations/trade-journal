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
      "--tt-text-muted",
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
    expect(
      await effectiveOpacity(primaryBtn),
      "primary button not faded by ancestor opacity",
    ).toBeGreaterThan(0.98)
    expectRgbClose(
      primaryFg,
      await tokenColorInControlsHost(page, "--tt-on-accent"),
      "primary button on-accent foreground",
    )

    const secondaryBtn = page.getByTestId("showcase.button-secondary")
    const secondaryBorder = await secondaryBtn.evaluate(
      (el) => getComputedStyle(el).borderTopColor,
    )
    expect(secondaryBorder).toBe(await tokenColor(page, "--tt-border"))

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