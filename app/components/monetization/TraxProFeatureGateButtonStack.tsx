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
  layout?: "stack" | "row" | "split"
  showPreview?: boolean
}

const actionButtonClass = cn(
  buttonVariants({ size: "md" }),
  "min-h-11 w-full justify-center px-5 text-sm font-semibold sm:w-auto sm:min-w-[11.5rem]"
)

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
    showPreview &&
    resolvedPreview != null &&
    (previewFeatureOverride != null || supportsInteractivePreview(feature))

  const showUpgrade = canPresentPaywall
  const onlyUpgrade = showUpgrade && !showsPreview
  const onlyPreview = showsPreview && !showUpgrade

  const layoutClass =
    layout === "split"
      ? cn(
          "flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3",
          showUpgrade && showsPreview && "sm:justify-end"
        )
      : layout === "row"
        ? cn(
            "flex w-full flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-stretch sm:justify-center",
            onlyUpgrade && "sm:justify-center",
            onlyPreview && "sm:justify-center"
          )
        : "flex w-full flex-col gap-2"

  return (
    <div className={cn(layoutClass, className)}>
      {showsPreview && resolvedPreview ? (
        <button
          type="button"
          className={cn(actionButtonClass, buttonVariants({ variant: "secondary" }))}
          onClick={() => {
            if (beginTraxsProPreview(resolvedPreview)) onPreviewBegin?.()
          }}
          data-testid={previewTestId}
        >
          {TRAXPRO_PREVIEW_SAMPLE_BUTTON}
        </button>
      ) : null}
      {showUpgrade ? (
        <button
          type="button"
          className={cn(actionButtonClass, buttonVariants({ variant: "primary" }))}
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