"use client"

import Link from "next/link"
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
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"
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
  /** `teaser` = compact overlay; `page` = full-page lock min-height. */
  variant?: "default" | "teaser" | "page"
  showBackLink?: boolean
}

/** Compact upgrade preview for verified Free users — mirrors iOS `TraxProFeaturePreviewCard`. */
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
  showBackLink = false,
}: TraxProFeaturePreviewCardProps) {
  const { profile } = useUserProfile()
  const { canPresentPaywall, flags } = useProGate(profile)
  const subtitle =
    message ??
    proGateSubtitle({ type: "feature", feature })
  const previewFeature =
    previewFeatureOverride ?? previewFeatureForProFeature(feature)
  const canPreview =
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

  const padding =
    variant === "page" ? "p-6 md:p-8" : "p-5"

  return (
    <section
      className={cn(
        traxProGateCardClassName,
        padding,
        variant === "page" ? "flex min-h-[220px] flex-col justify-center text-center" : "",
        className
      )}
      data-testid={testId}
    >
      <div
        className={cn(
          variant === "page"
            ? "mx-auto flex max-w-md flex-col items-center gap-3"
            : "flex items-start gap-2"
        )}
      >
        <Lock
          className={cn(
            "shrink-0 text-[color:var(--tt-accent)]",
            variant === "page" ? "h-5 w-5" : "mt-0.5 h-4 w-4"
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1 space-y-3">
          <h2
            className={cn(
              "font-semibold leading-snug text-[color:var(--tt-text)]",
              variant === "page" ? "text-lg" : "text-base"
            )}
          >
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
              layout={variant === "page" ? "row" : "stack"}
            />
          ) : null}
          {flags?.entitlementEnforcementEnabled && !canPresentPaywall && !canPreview ? (
            <p className="text-xs text-[color:var(--tt-text-muted)]">
              {TRAXPRO_PAYWALL_UNAVAILABLE_FOOTNOTE}
            </p>
          ) : null}
          {showBackLink ? (
            <Link
              href="/dashboard"
              className="inline-block text-sm font-medium text-[color:var(--tt-text-link)] hover:underline"
            >
              Back to Dashboard
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  )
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