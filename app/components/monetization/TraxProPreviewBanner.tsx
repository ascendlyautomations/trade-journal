"use client"

import { FileSearch } from "lucide-react"
import { buttonVariants, cn } from "@/app/components/ui"
import type { ProFeatureKind } from "@/lib/proGateReason"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"
import { useProGate } from "@/lib/useProGate"
import { useUserProfile } from "@/lib/useUserProfile"
import { endTraxsProPreview } from "@/lib/traxsProPreviewSession"
import { traxProPreviewBannerClassName } from "@/app/components/monetization/traxProPresentationChrome"
import {
  TRAXPRO_EXIT_PREVIEW_BUTTON,
  TRAXPRO_PREVIEW_GENERIC_SUBTITLE,
  TRAXPRO_SAMPLE_DATA_TITLE,
  TRAXPRO_UNLOCK_BUTTON,
} from "@/lib/monetization/traxProPresentationCopy"

type Props = {
  feature: ProFeatureKind
  subtitle?: string
  className?: string
  testId?: string
}

/** Sample-data chrome for active TraxsPro previews — mirrors iOS `TraxsProSampleDataHeader`. */
export default function TraxProPreviewBanner({
  feature,
  subtitle = TRAXPRO_PREVIEW_GENERIC_SUBTITLE,
  className,
  testId = "traxpro.preview.banner",
}: Props) {
  const { profile } = useUserProfile()
  const { canPresentPaywall } = useProGate(profile)
  const upgrade = useProUpgradeOptional()

  return (
    <div
      className={cn(traxProPreviewBannerClassName, className)}
      role="status"
      data-testid={testId}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 gap-2">
          <FileSearch
            className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
            aria-hidden
          />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[color:var(--tt-text)]">
              {TRAXPRO_SAMPLE_DATA_TITLE}
            </p>
            <p className="mt-0.5 text-xs leading-snug text-[color:var(--tt-text-secondary)]">
              {subtitle}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:items-end">
          <button
            type="button"
            className="text-xs font-semibold text-[color:var(--tt-text-secondary)] hover:text-[color:var(--tt-text)]"
            onClick={() => endTraxsProPreview()}
            data-testid={`${testId}.exit`}
          >
            {TRAXPRO_EXIT_PREVIEW_BUTTON}
          </button>
          {canPresentPaywall ? (
            <button
              type="button"
              className={cn(
                buttonVariants({ variant: "primary", size: "sm" }),
                "rounded-full px-3 py-1 text-xs"
              )}
              onClick={() =>
                upgrade?.presentProUpgrade({
                  reason: { type: "feature", feature },
                })
              }
              data-testid={`${testId}.unlock`}
            >
              {TRAXPRO_UNLOCK_BUTTON}
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}