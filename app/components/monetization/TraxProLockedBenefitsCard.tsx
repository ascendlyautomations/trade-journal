"use client"

import { Lock } from "lucide-react"
import { cn } from "@/app/components/ui"
import type { ProFeatureKind } from "@/lib/proGateReason"
import type { TraxsProPreviewFeature } from "@/lib/traxsProPreviewSession"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"

export type TraxProLockedBenefit = {
  title: string
  detail: string
}

type Props = {
  heading?: string
  benefits: readonly TraxProLockedBenefit[]
  feature: ProFeatureKind
  previewFeature?: TraxsProPreviewFeature
  previewTestId?: string
  unlockTestId?: string
  testId?: string
  className?: string
  buttonLayout?: "stack" | "row" | "split"
  benefitsLayout?: "list" | "grid"
}

/** Compact locked analytics surface — lock heading, benefit list, shared actions. */
export default function TraxProLockedBenefitsCard({
  heading = "Included with TraxPro",
  benefits,
  feature,
  previewFeature,
  previewTestId,
  unlockTestId,
  testId,
  className,
  buttonLayout = "stack",
  benefitsLayout = "list",
}: Props) {
  const benefitsListClass =
    benefitsLayout === "grid"
      ? "tt-traxpro-locked-benefits-grid grid gap-2 sm:grid-cols-3"
      : "space-y-3"

  const benefitItemClass =
    benefitsLayout === "grid"
      ? "tt-traxpro-locked-benefit-tile rounded-[var(--tt-radius-md)] border border-[color:var(--tt-border-subtle)] bg-[color:var(--tt-surface-nested)] p-3"
      : "flex gap-2"

  return (
    <section
      className={cn(traxProGateCardClassName, "p-5", className)}
      data-testid={testId}
    >
      <div className="flex items-start gap-2">
        <Lock
          className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
          aria-hidden
        />
        <div className="min-w-0 flex-1 space-y-3">
          <h3 className="text-base font-semibold leading-snug text-[color:var(--tt-text)]">
            {heading}
          </h3>
          <ul className={benefitsListClass}>
            {benefits.map((item) => (
              <li key={item.title} className={benefitItemClass}>
                {benefitsLayout === "list" ? (
                  <Lock
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--tt-text-muted)]"
                    aria-hidden
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[color:var(--tt-text)]">
                    {item.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-[color:var(--tt-text-secondary)]">
                    {item.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <TraxProFeatureGateButtonStack
            feature={feature}
            previewFeature={previewFeature}
            previewTestId={previewTestId}
            unlockTestId={unlockTestId}
            layout={buttonLayout}
          />
        </div>
      </div>
    </section>
  )
}