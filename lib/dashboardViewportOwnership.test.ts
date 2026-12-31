import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { readFileSync } from "node:fs"
import {
  MOBILE_WEB_SHELL_MEDIA,
  DESKTOP_APP_SHELL_MEDIA,
  MOBILE_WEB_SHELL_MAX_WIDTH_PX,
  DESKTOP_APP_SHELL_MIN_WIDTH_PX,
} from "./mobileWebShellBreakpoint.ts"

const read = (file: string) =>
  readFileSync(new URL(`../${file}`, import.meta.url), "utf8")
const page = read("app/(app)/dashboard/page.tsx")
const v2Css = read("app/(app)/dashboard/dashboardV2Canvas.css")
const canvasCss = read("app/(app)/dashboard/dashboardCanvas.css")
const chart = read("app/components/dashboard/DashboardCharts.tsx")
const psychology = read("app/components/dashboard/DashboardPsychologyInsights.tsx")

describe("dashboard viewport ownership (static route contract)", () => {
  it("uses the coordinated 1024px shell boundary for phone, tablet, and desktop", () => {
    assert.equal(MOBILE_WEB_SHELL_MEDIA, "(max-width: 1023px)")
    assert.equal(DESKTOP_APP_SHELL_MEDIA, "(min-width: 1024px)")
    for (const width of [390, 768, 1023, 1024, 1100, 1440]) {
      assert.notEqual(
        width <= MOBILE_WEB_SHELL_MAX_WIDTH_PX,
        width >= DESKTOP_APP_SHELL_MIN_WIDTH_PX,
        `exactly one shell must own width ${width}`
      )
    }
    assert.equal(1023.5 <= MOBILE_WEB_SHELL_MAX_WIDTH_PX, false)
    assert.match(page, /const isMobileDashboard = useMobileWebShellViewport\(\)/)
    assert.match(
      page,
      /\{isMobileDashboard \? \(\s*<div className="tt-dash-v2-mobile">[\s\S]+?\) : \(\s*<div className="tt-dash-v2-main">/
    )
  })

  it("mounts the existing phone charts only in the mobile branch and keeps entitlement gates", () => {
    assert.equal((page.match(/<DashboardCharts\b/g) ?? []).length, 1)
    assert.match(
      page,
      /<div className="tt-dash-v2-mobile">[\s\S]+?<DashboardCharts\s+isPro=\{dashboardShowsPremiumLayout\}\s+mobileOnly/
    )
    assert.match(page, /mobileProTabs=\{\s*dashboardShowsPremiumLayout\s*\? \{/)
    assert.match(
      page,
      /dashboardShowsPremiumLayout = verifiedTraxPro \|\| dashboardPreviewActive/
    )
    assert.match(page, /!dashboardShowsPremiumLayout \? recentTradesSection : null/)
    assert.match(page, /<DashboardTradingReports\b/)
    assert.match(page, /<EntitlementStatusNotice\b/)
    assert.match(page, /<DashboardPremiumPreviewSection\b/)
  })

  it("avoids mounting legacy hidden desktop chart trees in the phone presentation", () => {
    assert.match(chart, /mobileOnly = false/)
    assert.match(
      chart,
      /const sessionChartDesktop = !mobileOnly && deferredSectionsReady/
    )
    assert.match(
      chart,
      /const maxDrawdownSlot =\s*!mobileOnly && isPro && showDrawdown/
    )
    assert.match(
      chart,
      /const desktopEquity =\s*!mobileOnly && showEquity && deferredSectionsReady/
    )
    assert.match(chart, /const desktopSide = !mobileOnly && isPro/)
    assert.match(
      chart,
      /<DashboardEquityCurve\s+variant="mobile"\s+data=\{equityData\}/
    )
  })

  it("hides the SSR desktop fallback on phones and prevents the tablet hybrid", () => {
    assert.match(v2Css, /\.tt-dash-v2-main \{\s*display: flex;/)
    assert.match(v2Css, /\.tt-dash-v2-mobile \{\s*display: none;/)
    assert.match(
      v2Css,
      /@media \(max-width: 1023px\) \{\s*\[data-tt-dashboard-v2\] \.tt-dash-v2-main \{\s*display: none;\s*\}\s*\[data-tt-dashboard-v2\] \.tt-dash-v2-mobile \{\s*display: contents;/
    )
    assert.match(
      v2Css,
      /@media \(min-width: 1024px\) \{\s*\[data-tt-dashboard-v2\] \.tt-dash-v2-discipline-grid \{/
    )
    assert.match(
      canvasCss,
      /@media \(min-width: 1024px\) \{\s*\[data-tt-dashboard-v2\] \.tt-dash-hide-desktop-v1 \{/
    )
    assert.doesNotMatch(
      v2Css,
      /@media \(min-width: 768px\) \{\s*\[data-tt-dashboard-v2\] \.tt-dash-v2-discipline-grid/
    )
  })

  it("mounts a single scorecard and rules owner, with a full-trade action on either surface", () => {
    assert.equal((page.match(/<DashboardV2TradingRulesSection\b/g) ?? []).length, 1)
    assert.equal((page.match(/<DashboardTradingScorecard\b/g) ?? []).length, 1)
    assert.match(
      page,
      /!isMobileDashboard \? \(\s*<div[^>]+>\s*\{tradingRulesSection\}/
    )
    assert.match(
      page,
      /<div className="tt-dash-v2-mobile">\s*\{tradingScorecardSection\}\s*\{tradingRulesSection\}/
    )
    assert.match(
      page,
      /const trade = filteredTrades\.find\(\(row\) => String\(row\.id\) === id\)\s*if \(trade\) handleSelectRecentTrade\(trade\)/
    )
    assert.doesNotMatch(page, /handleSelectRecentTrade\(\{ id \}/)
  })

  it("moves the psychology portal with the rendered viewport owner", () => {
    assert.match(
      page,
      /placementKey=\{\[\s*isMobileDashboard \? "mobile" : "desktop"/
    )
    assert.match(psychology, /window\.matchMedia\(MOBILE_WEB_SHELL_MEDIA\)/)
    assert.match(
      psychology,
      /const id = mobile\.matches\s*\? PSYCHOLOGY_INSIGHTS_SLOT_ID\.mobile\s*:\s*PSYCHOLOGY_INSIGHTS_SLOT_ID\.desktop/
    )
    assert.doesNotMatch(psychology, /min-width: 768px/)
  })
})