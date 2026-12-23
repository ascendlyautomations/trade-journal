"use client"

import { Lock } from "lucide-react"
import { cn } from "@/app/components/ui"
import { useProGate } from "@/lib/useProGate"
import { useUserProfile } from "@/lib/useUserProfile"
import type { ProFeatureKind } from "@/lib/proGateReason"
import { proGateSubtitle } from "@/lib/proGateReason"
import type { TraxsProPreviewFeature } from "@/lib/traxsProPreviewSession"
import {
  previewFeatureForProFeature,
  supportsInteractivePreview,
} from "@/lib/traxsProPreviewCatalog"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"
import {
  traxProGateCardClassName,
  traxProPageGateIconShellClassName,
  traxProPageGateShellClassName,
} from "@/app/components/monetization/traxProPresentationChrome"
import {
  TRAXPRO_PAYWALL_UNAVAILABLE_FOOTNOTE,
  TRAXPRO_UNLOCK_BUTTON,
} from "@/lib/monetization/traxProPresentationCopy"

type TraxProFeaturePreviewCardProps = {
  title: string
  message?: string
  feature: ProFeatureKind
  className?: string
  testId?: string
  showActions?: boolean
  previewFeature?: TraxsProPreviewFeature
  onPreviewBegin?: () => void
  /** `teaser` = compact overlay; `page` = full-page lock card. */
  variant?: "default" | "teaser" | "page"
  /** @deprecated Full-page gates no longer show back links. */
  showBackLink?: boolean
  showPreview?: boolean
}

export default function TraxProFeaturePreviewCard({
  title,
  message,
  feature,
  className,
  testId,
  showActions = true,
  previewFeature: previewFeatureOverride,
  onPreviewBegin,
  variant = "default",
  showPreview = true,
}: TraxProFeaturePreviewCardProps) {
  const { profile } = useUserProfile()
  const { canPresentPaywall, flags } = useProGate(profile)
  const subtitle =
    message ??
    proGateSubtitle({ type: "feature", feature })
  const previewFeature =
    previewFeatureOverride ?? previewFeatureForProFeature(feature)
  const canPreview =
    showPreview &&
    previewFeature != null &&
    (previewFeatureOverride != null || supportsInteractivePreview(feature))

  if (variant === "teaser") {
    return (
      <TraxProFeaturePreviewCardTeaser
        title={title}
        feature={feature}
        className={className}
        testId={testId}
      />
    )
  }

  const isPage = variant === "page"
  const padding = isPage ? "p-7 md:p-9" : "p-5"

  const card = (
    <section
      className={cn(
        traxProGateCardClassName,
        padding,
        isPage
          ? "flex min-h-[240px] flex-col items-center justify-center text-center"
          : "",
        className
      )}
      data-testid={testId}
    >
      {isPage ? (
        <div className="flex w-full flex-col items-center gap-4">
          <div className={traxProPageGateIconShellClassName} aria-hidden>
            <Lock className="h-6 w-6 text-[color:var(--tt-accent)]" />
          </div>
          <div className="w-full space-y-3">
            <h2 className="text-xl font-semibold leading-snug text-[color:var(--tt-text)] md:text-2xl">
              {title}
            </h2>
            <p className="text-sm leading-relaxed text-[color:var(--tt-text-secondary)] md:text-base">
              {subtitle}
            </p>
          </div>
          {showActions ? (
            <TraxProFeatureGateButtonStack
              feature={feature}
              previewFeature={previewFeature ?? undefined}
              onPreviewBegin={onPreviewBegin}
              previewTestId={testId ? `${testId}.preview` : undefined}
              unlockTestId={testId ? `${testId}.upgrade` : undefined}
              layout="row"
              showPreview={showPreview}
            />
          ) : null}
          {flags?.entitlementEnforcementEnabled && !canPresentPaywall ? (
            <p className="text-xs text-[color:var(--tt-text-muted)]">
              {TRAXPRO_PAYWALL_UNAVAILABLE_FOOTNOTE}
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex items-start gap-2">
          <Lock
            className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
            aria-hidden
          />
          <div className="min-w-0 flex-1 space-y-3">
            <h2 className="text-base font-semibold leading-snug text-[color:var(--tt-text)]">
              {title}
            </h2>
            <p className="text-sm text-[color:var(--tt-text-secondary)]">{subtitle}</p>
            {showActions ? (
              <TraxProFeatureGateButtonStack
                feature={feature}
                previewFeature={previewFeature ?? undefined}
                onPreviewBegin={onPreviewBegin}
                previewTestId={testId ? `${testId}.preview` : undefined}
                unlockTestId={testId ? `${testId}.upgrade` : undefined}
                layout="stack"
                showPreview={showPreview}
              />
            ) : null}
            {flags?.entitlementEnforcementEnabled &&
            !canPresentPaywall &&
            !canPreview ? (
              <p className="text-xs text-[color:var(--tt-text-muted)]">
                {TRAXPRO_PAYWALL_UNAVAILABLE_FOOTNOTE}
              </p>
            ) : null}
          </div>
        </div>
      )}
    </section>
  )

  if (isPage) {
    return <div className={traxProPageGateShellClassName}>{card}</div>
  }

  return card
}

function TraxProFeaturePreviewCardTeaser({
  title,
  feature,
  className,
  testId,
}: {
  title?: string
  feature: ProFeatureKind
  className?: string
  testId?: string
}) {
  const upgrade = useProUpgradeOptional()

  return (
    <button
      type="button"
      onClick={() =>
        upgrade?.presentProUpgrade({
          reason: { type: "feature", feature },
        })
      }
      className={cn(
        traxProGateCardClassName,
        "flex min-h-[120px] w-full flex-col items-center justify-center p-4 text-center transition hover:border-[color:var(--tt-accent)]/40",
        className
      )}
      data-testid={testId}
    >
      {title ? (
        <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-[color:var(--tt-text-muted)]">
          {title}
        </p>
      ) : null}
      <p className="text-sm font-semibold text-[color:var(--tt-text)]">
        {TRAXPRO_UNLOCK_BUTTON}
      </p>
      <p className="mt-1 text-xs text-[color:var(--tt-accent)]">Tap to unlock</p>
    </button>
  )
}