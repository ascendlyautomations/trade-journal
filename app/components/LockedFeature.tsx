"use client"

import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import type { ProFeatureKind } from "@/lib/proGateReason"

type LockedFeatureProps = {
  title?: string
  description?: string
  feature?: ProFeatureKind
  /** When false, hides the secondary “Back to Dashboard” link (e.g. inside a modal). */
  showBackLink?: boolean
  className?: string
  /** Compact teaser — opens shared upgrade flow (legacy prop; card uses ProUpgradeProvider). */
  onUpgradeClick?: () => void
}

/** @deprecated Prefer `TraxProFeaturePreviewCard` directly — kept for analyst chart overlays. */
export default function LockedFeature({
  title,
  description,
  feature = "generic",
  showBackLink = true,
  className = "",
  onUpgradeClick,
}: LockedFeatureProps) {
  void onUpgradeClick

  if (onUpgradeClick) {
    return (
      <TraxProFeaturePreviewCard
        variant="teaser"
        title={title ?? "TraxPro feature"}
        feature={feature}
        className={className}
        showActions={false}
      />
    )
  }

  return (
    <TraxProFeaturePreviewCard
      variant="page"
      title={title ?? "TraxPro feature"}
      message={description}
      feature={feature}
      showBackLink={showBackLink}
      className={className}
    />
  )
}