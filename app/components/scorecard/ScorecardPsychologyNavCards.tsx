"use client"

import Link from "next/link"
import { LineChart, Sparkles } from "lucide-react"
import { useProUpgradeOptional } from "@/app/components/monetization/ProUpgradeProvider"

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
      <div className="tt-scorecard-v2-psych-icon" aria-hidden>
        <Icon className="h-5 w-5" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[color:var(--tt-text)]">{title}</p>
        <p className="mt-0.5 text-xs leading-snug text-[color:var(--tt-text-muted)]">
          {description}
        </p>
      </div>
    </>
  )

  if (locked && onUpgrade) {
    return (
      <button
        type="button"
        className="tt-scorecard-v2-psych-card w-full text-left"
        data-testid={testId}
        onClick={onUpgrade}
      >
        {body}
      </button>
    )
  }

  return (
    <Link href={href} className="tt-scorecard-v2-psych-card" data-testid={testId}>
      {body}
    </Link>
  )
}

export default function ScorecardPsychologyNavCards({ proFeatureUnlocked }: Props) {
  const upgrade = useProUpgradeOptional()

  if (!proFeatureUnlocked) {
    return (
      <section className="tt-scorecard-v2-card space-y-3" data-testid="scorecard.psychology.promo">
        <SectionIntro
          title="Unlock Your Trading Psychology"
          description="Understand how emotions and habits impact performance. TraxPro includes Psychology Analytics and the Psychology Coach."
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <NavCard
            href="/psychology/analytics"
            icon={LineChart}
            title="Psychology Analytics"
            description="Preview charts and patterns from your journal."
            testId="scorecard.psychologyAnalytics"
          />
          <NavCard
            href="/psychology/coach"
            icon={Sparkles}
            title="Psychology Coach"
            description="TraxPro AI coaching from your trading data."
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
          className="tt-v2-btn-primary w-full text-sm sm:w-auto"
          data-testid="scorecard.psychology.upgrade"
          onClick={() =>
            upgrade?.presentProUpgrade({
              reason: { type: "feature", feature: "premium_analytics" },
            })
          }
        >
          Upgrade to TraxsPro
        </button>
      </section>
    )
  }

  return (
    <section className="grid gap-3 sm:grid-cols-2" data-testid="scorecard.psychology.nav">
      <NavCard
        href="/psychology/analytics"
        icon={LineChart}
        title="Psychology Analytics"
        description="Deeper mindset and behavior charts for this journal."
        testId="scorecard.psychologyAnalytics"
      />
      <NavCard
        href="/psychology/coach"
        icon={Sparkles}
        title="Psychology Coach"
        description="Ask the AI coach about habits, emotions, and discipline."
        testId="scorecard.psychologyCoach"
      />
    </section>
  )
}

function SectionIntro({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="text-base font-semibold text-[color:var(--tt-text)]">{title}</h2>
      <p className="mt-1 text-sm text-[color:var(--tt-text-secondary)]">{description}</p>
    </div>
  )
}