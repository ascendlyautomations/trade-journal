import type { ProFeatureKind } from "@/lib/proGateReason"

/** Shared TraxPro UI copy — aligned with iOS `MonetizationPlanCopy` where noted. */

export const TRAXPRO_PREVIEW_SAMPLE_BUTTON = "Preview with sample data"
export const TRAXPRO_UPGRADE_BUTTON = "Upgrade to TraxPro"
export const TRAXPRO_MODAL_HEADING = TRAXPRO_UPGRADE_BUTTON
/** @deprecated Use TRAXPRO_UPGRADE_BUTTON */
export const TRAXPRO_UNLOCK_BUTTON = TRAXPRO_UPGRADE_BUTTON
export const TRAXPRO_EXIT_PREVIEW_BUTTON = "Exit Preview"
export const TRAXPRO_SAMPLE_DATA_TITLE = "Sample Data"

export const TRAXPRO_PREVIEW_GENERIC_SUBTITLE =
  "Explore TraxPro with demo trades and settings. Nothing here is saved to your journal."

export const TRAXPRO_PAYWALL_UNAVAILABLE_FOOTNOTE =
  "TraxPro upgrades aren't available in this environment yet. Check back soon or contact support if you already subscribe."

export function proGateFeatureTitle(feature: ProFeatureKind): string {
  switch (feature) {
    case "ai_analyst":
      return "AI Analyst"
    case "backtest_lab":
      return "Backtest Lab"
    case "prop_firm":
      return "Prop Firm tools"
    case "copy_trading":
      return "Copy Trading"
    case "premium_analytics":
      return "Premium analytics"
    case "trading_reports":
      return "Trading reports"
    case "performance_exports":
      return "Performance exports"
    default:
      return "TraxPro feature"
  }
}