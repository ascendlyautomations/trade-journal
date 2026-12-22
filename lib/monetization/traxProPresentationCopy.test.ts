;(function () {
  const assert = require("node:assert/strict")
  const { describe, it } = require("node:test")

  const {
    TRAXPRO_PREVIEW_SAMPLE_BUTTON,
    TRAXPRO_UPGRADE_BUTTON,
    TRAXPRO_UNLOCK_BUTTON,
    TRAXPRO_MODAL_HEADING,
    proGateFeatureTitle,
  } = require("./traxProPresentationCopy.ts")

  describe("traxProPresentationCopy", () => {
    it("uses standardized upgrade and preview labels", () => {
      assert.equal(TRAXPRO_UPGRADE_BUTTON, "Upgrade to TraxPro")
      assert.equal(TRAXPRO_UNLOCK_BUTTON, TRAXPRO_UPGRADE_BUTTON)
      assert.equal(TRAXPRO_PREVIEW_SAMPLE_BUTTON, "Preview with sample data")
      assert.equal(TRAXPRO_MODAL_HEADING, TRAXPRO_UPGRADE_BUTTON)
    })

    it("keeps contextual feature titles", () => {
      assert.equal(proGateFeatureTitle("ai_analyst"), "AI Analyst")
      assert.equal(proGateFeatureTitle("prop_firm"), "Prop Firm tools")
    })
  })
})()