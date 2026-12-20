/**
 * Keep in sync with lib/contextualTour/catalog.ts walkthroughSteps (21 steps).
 */
export const WALKTHROUGH_STEP_TITLE_PATTERNS = [
  /home tab/i,
  /getting started/i,
  /accounts & timeframe/i,
  /your trade journal/i,
  /performance reports/i,
  /withdrawals & expenses/i,
  /trading calendar/i,
  /feed tab/i,
  /feed filters/i,
  /trade rooms/i,
  /^explore$/i,
  /create tab/i,
  /messages tab/i,
  /profile tab/i,
  /profile header/i,
  /your trade room/i,
  /profile insights/i,
  /settings button/i,
  /^appearance$/i,
  /^trading rules$/i,
  /^trading rules$/i,
]

export const WALKTHROUGH_STEP_COUNT = WALKTHROUGH_STEP_TITLE_PATTERNS.length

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
    await page.getByRole("button", { name: /^next$/i }).click()
    await page.waitForTimeout(1200)
  }
}

/**
 * Walk all informational steps; handles final trading-rules prompt.
 */
export async function walkFullTour(page) {
  for (let i = 0; i < WALKTHROUGH_STEP_COUNT; i++) {
    await page
      .locator("#tt-contextual-tour-title")
      .filter({ hasText: WALKTHROUGH_STEP_TITLE_PATTERNS[i] })
      .waitFor({ timeout: 90000 })
    const isLast = i === WALKTHROUGH_STEP_COUNT - 1
    if (isLast) {
      const later = page.getByRole("button", { name: /maybe later|not now|skip/i })
      await later.first().click({ timeout: 15000 })
      await page.waitForTimeout(800)
      break
    }
    await page.getByRole("button", { name: /^next$/i }).click()
    await page.waitForTimeout(1200)
  }
}