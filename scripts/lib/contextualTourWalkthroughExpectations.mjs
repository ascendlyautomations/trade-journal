/**
 * Keep in sync with lib/contextualTour/catalog.ts walkthroughSteps (17 steps).
 */
export const WALKTHROUGH_STEP_TITLE_PATTERNS = [
  /welcome to tradetraxs/i,
  /getting started/i,
  /your dashboard/i,
  /your trading journal/i,
  /trading discipline/i,
  /trading psychology/i,
  /^feed$/i,
  /your profile/i,
  /^messages$/i,
  /trade rooms/i,
  /expense tracker/i,
  /psychology coach/i,
  /create anything/i,
  /^settings$/i,
  /^appearance$/i,
  /trading rules/i,
  /you're all set/i,
]

export const WALKTHROUGH_STEP_COUNT = WALKTHROUGH_STEP_TITLE_PATTERNS.length

/** Steps that must resolve a spotlight with usable geometry (0-based catalog index). */
export const WALKTHROUGH_SPOTLIGHT_CHECKS = [
  { index: 2, target: "desktopNavDashboard", minWidth: 20, minHeight: 20 },
  { index: 3, target: "desktopNavTrades", minWidth: 20, minHeight: 20 },
  { index: 5, target: "desktopNavPsychologyAnalytics", minWidth: 20, minHeight: 20 },
  { index: 11, target: "desktopNavCreate", minWidth: 20, minHeight: 20 },
]

/** Index of dashboard Getting Started spotlight step. */
export const GETTING_STARTED_STEP_INDEX = 1

/**
 * Advance contextual tour until step index (inclusive), clicking Next between steps.
 */
export async function advanceTourToStep(page, targetIndex) {
  if (targetIndex >= WALKTHROUGH_STEP_COUNT) {
    throw new Error(`targetIndex ${targetIndex} >= ${WALKTHROUGH_STEP_COUNT}`)
  }
  for (let i = 0; i <= targetIndex; i++) {
    await page
      .locator("#tt-contextual-tour-title")
      .filter({ hasText: WALKTHROUGH_STEP_TITLE_PATTERNS[i] })
      .waitFor({ timeout: 90000 })
    if (i === targetIndex) break
    if (i === 15) {
      await page.getByRole("button", { name: /maybe later/i }).click()
    } else {
      await page.getByRole("button", { name: /^next$/i }).click()
    }
    await page.waitForTimeout(1200)
  }
}

export async function waitTourSpotlightForTarget(page, target, { minWidth = 20, minHeight = 20 } = {}) {
  await page.waitForFunction(
    ({ id, w, h }) => {
      const el = document.querySelector(`[data-tt-tour-target="${id}"]`)
      if (!el) return false
      const r = el.getBoundingClientRect()
      return r.width >= w && r.height >= h && r.bottom > 0 && r.top < window.innerHeight
    },
    { id: target, w: minWidth, h: minHeight },
    { timeout: 60000 }
  )
  const ring = page.locator("[data-tt-contextual-tour-ring]")
  await ring.waitFor({ state: "visible", timeout: 15000 }).catch(() => {})
}

/**
 * Walk all informational steps; handles trading-rules prompt then finish card.
 */
export async function walkFullTour(page) {
  for (let i = 0; i < WALKTHROUGH_STEP_COUNT; i++) {
    await page
      .locator("#tt-contextual-tour-title")
      .filter({ hasText: WALKTHROUGH_STEP_TITLE_PATTERNS[i] })
      .waitFor({ timeout: 90000 })
    const isLast = i === WALKTHROUGH_STEP_COUNT - 1
    if (isLast) {
      await page.getByRole("button", { name: /^finish$/i }).click()
      await page.waitForTimeout(800)
      break
    }
    if (i === 15) {
      await page.getByRole("button", { name: /maybe later/i }).click()
    } else {
      await page.getByRole("button", { name: /^next$/i }).click()
    }
    await page.waitForTimeout(1200)
  }
}