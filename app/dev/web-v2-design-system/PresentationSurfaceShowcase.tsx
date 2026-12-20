"use client"

import TradesPageTradeCard from "@/app/components/TradesPageTradeCard"
import FeedPostCard from "@/app/components/feed/FeedPostCard"
import PsychologySummarySection from "@/app/components/psychology/PsychologySummarySection"
import AppCard from "@/app/components/presentation/AppCard"
import PresentationHeading from "@/app/components/presentation/PresentationHeading"
import MetricCell from "@/app/components/presentation/MetricCell"
import { DEMO_FEED_POSTS, DEMO_TRADES } from "@/lib/demo/fixtures"
import { DEMO_USER_ID } from "@/lib/demo/constants"
import { psychologyShowcaseSummary } from "./presentationFixtures"
import { MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS } from "@/lib/webAppearance/presentationRoles"

const noop = () => {}

export default function PresentationSurfaceShowcase() {
  const trade = DEMO_TRADES[0]

  return (
    <div className="space-y-10" data-testid="showcase.surface-families">
      <section
        className="space-y-3"
        data-testid="showcase.trades"
        data-tt-app
        data-tt-trades-v2
      >
        <PresentationHeading level="section-heading">
          Production — Trades list card
        </PresentationHeading>
        <div className="max-w-md">
          <TradesPageTradeCard
            trade={trade}
            suppressScreenshot
            onEdit={noop}
            onDelete={noop}
            onSendClick={noop}
            onImageClick={noop}
          />
        </div>
      </section>

      <section
        className="space-y-3"
        data-testid="showcase.explore"
        data-tt-app
        data-tt-explore-v2
      >
        <PresentationHeading level="section-heading">Production — Explore panel</PresentationHeading>
        <div className="tt-explore-v2-panel max-w-sm" data-testid="presentation.explore.primary-panel">
          <p className="text-sm font-semibold text-[color:var(--tt-text)]">Discover traders</p>
          <p className="mt-1 text-xs text-[color:var(--tt-text-muted)]">Fixture panel shell</p>
        </div>
      </section>

      <section
        className="space-y-3"
        data-testid="showcase.settings"
        data-tt-app
        data-tt-settings-v2
      >
        <PresentationHeading level="section-heading">Production — Settings card</PresentationHeading>
        <section
          className="tt-settings-v2-card tt-settings-v2-card-pad max-w-md"
          data-testid="presentation.settings.primary-card"
        >
          <MetricCell label="Broker status" value="Connected" />
        </section>
      </section>

      <section
        className="space-y-3"
        data-testid="showcase.psychology"
        data-tt-app
        data-tt-psychology-v2
      >
        <PresentationHeading level="section-heading">Production — Psychology card</PresentationHeading>
        <div className="max-w-lg">
          <PsychologySummarySection summary={psychologyShowcaseSummary} variant="v2" />
        </div>
      </section>

      <section className="space-y-3" data-testid="showcase.semantic-legacy-conflict">
        <PresentationHeading level="section-heading">
          Semantic L1 vs legacy bg utility (same node)
        </PresentationHeading>
        <AppCard
          className="bg-white/10 p-4"
          data-testid="presentation.card-with-legacy-bg"
        >
          <MetricCell label="Standalone" value="L1" />
          <AppCard nested className="mt-2 p-3" data-testid="presentation.nested-in-legacy-parent">
            <MetricCell label="Inset" value="L2" />
          </AppCard>
        </AppCard>
      </section>

      <section
        className="space-y-2"
        data-testid="showcase.transparent-wrapper"
        data-tt-dashboard-v2
        data-tt-app
      >
        <PresentationHeading level="section-heading">Transparent structural wrapper</PresentationHeading>
        <p className="tt-dash-v2-mosaic-major-title text-sm font-semibold uppercase tracking-wide">
          Section label only (no card surface)
        </p>
        <div
          className="tt-dash-v2-stack max-w-md"
          data-testid="presentation.dashboard.transparent-stack"
        >
          <span className="text-xs text-[color:var(--tt-text-muted)]">Layout stack — no card bg</span>
        </div>
      </section>

      <section className="space-y-3" data-testid="showcase.mobile-shell" data-tt-app>
        <PresentationHeading level="section-heading">Mobile primary card shell</PresentationHeading>
        <div
          className="tt-mobile-web-page-shell max-w-sm bg-[var(--tt-page)] px-3 py-3"
          data-testid="presentation.mobile.page-shell"
        >
          <div className={`${MOBILE_WEB_PRIMARY_CARD_SURFACE_CLASS} px-3 py-3`} data-testid="presentation.mobile.primary-card">
            <MetricCell label="Mobile card" value="L1" />
          </div>
        </div>
      </section>

      <section className="space-y-3" data-testid="showcase.feed.surface-ref">
        <PresentationHeading level="section-heading">Feed post (surface ref)</PresentationHeading>
        <div className="tt-feed-v2-page max-w-xl" data-tt-feed-v2 data-tt-app>
          <FeedPostCard
            post={DEMO_FEED_POSTS[0]}
            user={{ id: DEMO_USER_ID }}
            preview
            onSelectPost={noop}
            onOpenComments={noop}
            onToggleLike={noop}
            onSharePost={noop}
          />
        </div>
      </section>
    </div>
  )
}