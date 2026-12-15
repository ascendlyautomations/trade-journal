import type { ProFeatureKind } from "./proGateReason.ts"
import type { TraxsProPreviewFeature } from "./traxsProPreviewSession.ts"

export function supportsInteractivePreview(feature: ProFeatureKind): boolean {
  return previewFeatureForProFeature(feature) != null
}

export function previewFeatureForProFeature(
  feature: ProFeatureKind
): TraxsProPreviewFeature | null {
  switch (feature) {
    case "trading_reports":
      return "reports"
    case "premium_analytics":
      return "dashboard"
    case "prop_firm":
      return "expenseTracker"
    case "backtest_lab":
      return "backtestLab"
    default:
      return null
  }
}