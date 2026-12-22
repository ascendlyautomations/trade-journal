"use client"

import { buttonVariants, cn } from "@/app/components/ui"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"
import { useProGate } from "@/lib/useProGate"
import { useUserProfile } from "@/lib/useUserProfile"
import type { ProFeatureKind } from "@/lib/proGateReason"
import {
  beginTraxsProPreview,
  type TraxsProPreviewFeature,
} from "@/lib/traxsProPreviewSession"
import {
  previewFeatureForProFeature,
  supportsInteractivePreview,
} from "@/lib/traxsProPreviewCatalog"
import {
  TRAXPRO_PREVIEW_SAMPLE_BUTTON,
  TRAXPRO_UNLOCK_BUTTON,
} from "@/lib/monetization/traxProPresentationCopy"

type Props = {
  feature: ProFeatureKind
  previewFeature?: TraxsProPreviewFeature
  onPreviewBegin?: () => void
  previewTestId?: string
  unlockTestId?: string
  className?: string
  /** Full-width stacked buttons (iOS reference layout). */
  layout?: "stack" | "row"
  showPreview?: boolean
}

/**
 * Shared Free-tier actions under gated TraxsPro surfaces — mirrors iOS
 * `MonetizationPlanPresentation.TraxsProFeatureGateButtonStack`.
 */
export default function TraxProFeatureGateButtonStack({
  feature,
  previewFeature: previewFeatureOverride,
  onPreviewBegin,
  previewTestId,
  unlockTestId,
  className,
  layout = "stack",
  showPreview = true,
}: Props) {
  const { profile } = useUserProfile()
  const { canPresentPaywall } = useProGate(profile)
  const upgrade = useProUpgradeOptional()

  const resolvedPreview =
    previewFeatureOverride ?? previewFeatureForProFeature(feature)
  const showsPreview =
    resolvedPreview != null &&
    (previewFeatureOverride != null || supportsInteractivePreview(feature))

  const layoutClass =
    layout === "row"
      ? "flex flex-col gap-2 sm:flex-row sm:flex-wrap"
      : "flex w-full flex-col gap-2"

  return (
    <div className={cn(layoutClass, className)}>
      {showPreview && showsPreview && resolvedPreview ? (
        <button
          type="button"
          className={cn(buttonVariants({ variant: "secondary", size: "md" }), "w-full sm:w-auto")}
          onClick={() => {
            if (beginTraxsProPreview(resolvedPreview)) onPreviewBegin?.()
          }}
          data-testid={previewTestId}
        >
          {TRAXPRO_PREVIEW_SAMPLE_BUTTON}
        </button>
      ) : null}
      {canPresentPaywall ? (
        <button
          type="button"
          className={cn(buttonVariants({ variant: "primary", size: "md" }), "w-full sm:w-auto")}
          onClick={() =>
            upgrade?.presentProUpgrade({
              reason: { type: "feature", feature },
            })
          }
          data-testid={unlockTestId}
        >
          {TRAXPRO_UNLOCK_BUTTON}
        </button>
      ) : null}
    </div>
  )
}