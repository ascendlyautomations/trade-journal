"use client"

import Link from "next/link"
import { ChevronRight, LineChart, Sparkles } from "lucide-react"
import { cn } from "@/app/components/ui"
import TraxProFeaturePreviewCard from "@/app/components/monetization/TraxProFeaturePreviewCard"
import TraxProFeatureGateButtonStack from "@/app/components/monetization/TraxProFeatureGateButtonStack"
import { traxProGateCardClassName } from "@/app/components/monetization/traxProPresentationChrome"
import {
  dashV2QuickActionCard,
  dashV2QuickActionChevron,
  dashV2QuickActionDesc,
  dashV2QuickActionIconWrap,
  dashV2QuickActionTitle,
} from "@/app/components/dashboard/v2/dashboardV2Styles"

type Props = {
  proFeatureUnlocked: boolean
}

function NavCard({
  href,
  icon: Icon,
  title,
  description,
  testId,
}: {
  href: string
  icon: typeof LineChart
  title: string
  description: string
  testId: string
}) {
  return (
    <Link href={href} className={dashV2QuickActionCard} data-testid={testId}>
      <span className={dashV2QuickActionIconWrap} aria-hidden>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={dashV2QuickActionTitle}>{title}</span>
        <span className={`mt-0.5 block ${dashV2QuickActionDesc}`}>{description}</span>
      </span>
      <ChevronRight className={dashV2QuickActionChevron} aria-hidden />
    </Link>
  )
}

function LockedNavLink({
  href,
  icon: Icon,
  title,
  description,
  testId,
}: {
  href: string
  icon: typeof LineChart
  title: string
  description: string
  testId: string
}) {
  return (
    <Link
      href={href}
      className={cn(
        traxProGateCardClassName,
        dashV2QuickActionCard,
        "border-[color:var(--tt-border)] bg-[color:var(--tt-surface-raised)]"
      )}
      data-testid={testId}
    >
      <span className={dashV2QuickActionIconWrap} aria-hidden>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={dashV2QuickActionTitle}>{title}</span>
        <span className={`mt-0.5 block ${dashV2QuickActionDesc}`}>{description}</span>
      </span>
      <ChevronRight className={dashV2QuickActionChevron} aria-hidden />
    </Link>
  )
}

export default function ScorecardPsychologyNavCards({ proFeatureUnlocked }: Props) {
  if (!proFeatureUnlocked) {
    return (
      <section className="tt-scorecard-v2-psych-section" data-testid="scorecard.psychology.promo">
        <h2 className="tt-scorecard-v2-psych-section-title">Trading psychology</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <LockedNavLink
            href="/psychology/analytics"
            icon={LineChart}
            title="Psychology Analytics"
            description="Charts and patterns from your journal."
            testId="scorecard.psychologyAnalytics"
          />
          <TraxProFeaturePreviewCard
            variant="teaser"
            title="Psychology Coach"
            feature="premium_analytics"
            testId="scorecard.psychologyCoach"
            className="min-h-0"
          />
        </div>
        <TraxProFeatureGateButtonStack
          feature="premium_analytics"
          layout="row"
          className="mt-3"
          previewTestId="scorecard.psychology.preview"
          unlockTestId="scorecard.psychology.upgrade"
        />
      </section>
    )
  }

  return (
    <section className="tt-scorecard-v2-psych-section" data-testid="scorecard.psychology.nav">
      <h2 className="tt-scorecard-v2-psych-section-title">Trading psychology</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <NavCard
          href="/psychology/analytics"
          icon={LineChart}
          title="Psychology Analytics"
          description="Mindset and behavior charts for this journal."
          testId="scorecard.psychologyAnalytics"
        />
        <NavCard
          href="/psychology/coach"
          icon={Sparkles}
          title="Psychology Coach"
          description="Ask the AI coach about habits and discipline."
          testId="scorecard.psychologyCoach"
        />
      </div>
    </section>
  )
}