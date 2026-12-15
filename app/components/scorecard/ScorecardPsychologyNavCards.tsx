"use client"

import Link from "next/link"
import { ChevronRight, LineChart, Sparkles } from "lucide-react"
import {
  dashV2QuickActionCard,
  dashV2QuickActionChevron,
  dashV2QuickActionDesc,
  dashV2QuickActionIconWrap,
  dashV2QuickActionTitle,
} from "@/app/components/dashboard/v2/dashboardV2Styles"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"
import { TRAXPRO_UNLOCK_BUTTON } from "@/lib/monetization/traxProPresentationCopy"

type Props = {
  proFeatureUnlocked: boolean
}

function NavCard({
  href,
  icon: Icon,
  title,
  description,
  testId,
  locked,
  onUpgrade,
}: {
  href: string
  icon: typeof LineChart
  title: string
  description: string
  testId: string
  locked?: boolean
  onUpgrade?: () => void
}) {
  const body = (
    <>
      <span className={dashV2QuickActionIconWrap} aria-hidden>
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <span className="min-w-0 flex-1">
        <span className={dashV2QuickActionTitle}>{title}</span>
        <span className={`mt-0.5 block ${dashV2QuickActionDesc}`}>{description}</span>
      </span>
      <ChevronRight className={dashV2QuickActionChevron} aria-hidden />
    </>
  )

  if (locked && onUpgrade) {
    return (
      <button
        type="button"
        className={`${dashV2QuickActionCard} w-full`}
        data-testid={testId}
        onClick={onUpgrade}
      >
        {body}
      </button>
    )
  }

  return (
    <Link href={href} className={dashV2QuickActionCard} data-testid={testId}>
      {body}
    </Link>
  )
}

export default function ScorecardPsychologyNavCards({ proFeatureUnlocked }: Props) {
  const upgrade = useProUpgradeOptional()

  if (!proFeatureUnlocked) {
    return (
      <section className="tt-scorecard-v2-psych-section" data-testid="scorecard.psychology.promo">
        <h2 className="tt-scorecard-v2-psych-section-title">Trading psychology</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <NavCard
            href="/psychology/analytics"
            icon={LineChart}
            title="Psychology Analytics"
            description="Charts and patterns from your journal."
            testId="scorecard.psychologyAnalytics"
          />
          <NavCard
            href="/psychology/coach"
            icon={Sparkles}
            title="Psychology Coach"
            description="TraxPro AI coaching from your data."
            testId="scorecard.psychologyCoach"
            locked
            onUpgrade={() =>
              upgrade?.presentProUpgrade({
                reason: { type: "feature", feature: "premium_analytics" },
              })
            }
          />
        </div>
        <button
          type="button"
          className="tt-v2-btn-primary mt-3 w-full text-sm sm:w-auto"
          data-testid="scorecard.psychology.upgrade"
          onClick={() =>
            upgrade?.presentProUpgrade({
              reason: { type: "feature", feature: "premium_analytics" },
            })
          }
        >
          {TRAXPRO_UNLOCK_BUTTON}
        </button>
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