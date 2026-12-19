"use client"

import DashboardV2HeroPerformance from "@/app/components/dashboard/v2/DashboardV2HeroPerformance"
import TradingScorecardDashboardSection from "@/app/components/scorecard/TradingScorecardDashboardSection"
import FeedPostCard from "@/app/components/feed/FeedPostCard"
import Button from "@/app/components/ui/Button"
import MetricCell from "@/app/components/presentation/MetricCell"
import PresentationHeading from "@/app/components/presentation/PresentationHeading"
import SignedFinancialText from "@/app/components/presentation/SignedFinancialText"
import TextLink from "@/app/components/presentation/TextLink"
import AppCard from "@/app/components/presentation/AppCard"
import { DEMO_FEED_POSTS } from "@/lib/demo/fixtures"
import { DEMO_USER_ID } from "@/lib/demo/constants"
import { chartTooltipStyles } from "@/lib/chartTheme"
import PresentationDiagnosticToolbar from "./PresentationDiagnosticToolbar"
import {
  PRESENTATION_BODY_CLASS,
  PRESENTATION_META_CLASS,
  PRESENTATION_ROLE_ATTR,
} from "@/lib/webAppearance/presentationRoles"
import {
  dashboardHeroShowcaseProps,
  scorecardShowcaseResult,
} from "./presentationFixtures"
import PresentationSurfaceShowcase from "./PresentationSurfaceShowcase"

const noop = () => {}

export default function PresentationProductionShowcase() {
  return (
    <div className="min-w-0 space-y-10">
      <section className="space-y-3">
        <PresentationHeading level="section-heading">
          Appearance &amp; diagnostics
        </PresentationHeading>
        <PresentationDiagnosticToolbar />
      </section>

      <div
        data-tt-presentation-root
        data-tt-presentation-migrated
        className="space-y-10"
      >
        <section className="space-y-3" data-testid="presentation.role-spec">
          <PresentationHeading level="section-heading">
            Role specification (presentation components)
          </PresentationHeading>
          <div className="grid gap-3 md:grid-cols-2">
            <AppCard className="space-y-3 p-4" data-testid="presentation-spec-outer-card">
              <div data-testid="presentation-spec-heading-card">
                <PresentationHeading level="card-heading">Card heading</PresentationHeading>
              </div>
              <div
                data-testid="presentation-spec-heading-section-wrapper"
                className="text-blue-300"
              >
                <div data-testid="presentation-spec-heading-section">
                  <PresentationHeading level="section-heading">
                    Section heading (inside legacy blue wrapper)
                  </PresentationHeading>
                </div>
              </div>
              <div data-testid="presentation-spec-metric">
                <MetricCell label="Metric label" value="42.0%" />
              </div>
              <FinancialSpecRow />
            </AppCard>
            <AppCard nested className="space-y-3 p-4" data-testid="presentation-spec-nested">
              <PresentationHeading level="subsection-heading">
                Nested surface
              </PresentationHeading>
              <div data-testid="presentation-spec-text-action">
                <TextLink href="#">Text action link</TextLink>
              </div>
              <p data-testid="presentation-spec-body">
                <span
                  {...{ [PRESENTATION_ROLE_ATTR]: "body" }}
                  className={PRESENTATION_BODY_CLASS}
                >
                  Supporting description for this control group.
                </span>
              </p>
              <p data-testid="presentation-spec-meta">
                <span
                  {...{ [PRESENTATION_ROLE_ATTR]: "meta" }}
                  className={PRESENTATION_META_CLASS}
                >
                  Metadata · updated 2h ago
                </span>
              </p>
              <div className="space-y-2" data-testid="presentation-spec-opacity-host">
                <div
                  className="h-2 rounded bg-[color:var(--tt-surface-nested)] opacity-40"
                  aria-hidden
                  data-testid="presentation-spec-opacity-decorator"
                />
                <div data-testid="presentation-spec-opacity-heading">
                  <PresentationHeading level="subsection-heading">
                    Subsection heading (outside faded ancestor)
                  </PresentationHeading>
                </div>
              </div>
            </AppCard>
          </div>
        </section>

        <section className="space-y-3" data-testid="showcase.leaderboard">
          <PresentationHeading level="section-heading">
            Leaderboard-style metrics (MetricCell)
          </PresentationHeading>
          <AppCard className="grid gap-3 p-4 sm:grid-cols-3">
            <MetricCell label="Daily P&amp;L" financialValue={1280.55} />
            <MetricCell label="Rank" value="#4" />
            <MetricCell label="Win rate" value="62%" />
          </AppCard>
        </section>

        <section className="space-y-3" data-testid="showcase.controls">
          <PresentationHeading level="section-heading">Controls</PresentationHeading>
          <AppCard className="flex flex-wrap gap-2 p-4">
            <Button variant="primary" data-testid="showcase.button-primary">
              Primary
            </Button>
            <Button variant="secondary" data-testid="showcase.button-secondary">
              Secondary
            </Button>
            <Button variant="ghost">Ghost</Button>
          </AppCard>
        </section>
      </div>

      <section
        className="space-y-3"
        data-testid="showcase.dashboard.hero"
        data-tt-app
        data-tt-dashboard-canvas
        data-tt-dashboard-v2
      >
        <PresentationHeading level="section-heading">
          Production — Dashboard hero (fixture)
        </PresentationHeading>
        <div className="max-w-5xl">
          <DashboardV2HeroPerformance {...dashboardHeroShowcaseProps(1280.55)} />
        </div>
        <div
          className="tt-dash-v2-charts-mosaic max-w-md pt-4"
          data-testid="showcase.dashboard.mosaic-fixture"
        >
          <section
            className="rounded-xl border border-white/10 bg-white/10"
            data-testid="presentation.dashboard.legacy-standalone-card"
          >
            <h3 className="px-4 pt-3 text-sm font-semibold text-white">
              Mosaic widget (fixture)
            </h3>
            <div
              className="mx-4 mb-4 mt-2 rounded-lg border border-white/10 bg-white/5 p-3"
              data-testid="presentation.dashboard.legacy-nested-tile"
            >
              <p className="text-xs text-gray-400">Inset metric tile</p>
            </div>
          </section>
        </div>
        <section className="space-y-3 pt-6" data-testid="showcase.scorecard">
          <PresentationHeading level="section-heading">
            Production — Scorecard section
          </PresentationHeading>
          <TradingScorecardDashboardSection
            result={scorecardShowcaseResult(72)}
            ready
            onOpenDetail={noop}
          />
        </section>
      </section>

      <PresentationSurfaceShowcase />

      <section className="space-y-3" data-testid="showcase.feed">
        <PresentationHeading level="section-heading">
          Production — Feed post (demo fixture, preview)
        </PresentationHeading>
        <div
          className="tt-feed-v2-page max-w-xl"
          data-tt-feed-v2
          data-tt-app
        >
          <div className="tt-feed-v2-column-inner">
            <div className="tt-feed-v2-timeline-stack">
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
          </div>
        </div>
      </section>

      <div
        data-tt-presentation-root
        data-tt-presentation-migrated
        className="space-y-10"
      >
        <section className="space-y-3" data-testid="showcase.chart-tooltip">
          <PresentationHeading level="section-heading">
            Chart tooltip (production chrome + signed value)
          </PresentationHeading>
          <AppCard className="p-4">
            <div
              className="inline-block px-3 py-2 text-sm shadow-md"
              data-testid="presentation-chart-tooltip"
              style={chartTooltipStyles.contentStyle}
            >
              <p
                className="mb-1 text-xs"
                style={chartTooltipStyles.labelStyle}
              >
                Equity
              </p>
              <p data-testid="presentation-chart-tooltip-value">
                <SignedFinancialText value={420} format={(n) => `+$${n.toLocaleString()}.00`} />
              </p>
            </div>
          </AppCard>
        </section>
      </div>
    </div>
  )
}

function FinancialSpecRow() {
  return (
    <div className="grid grid-cols-2 gap-2">
      <div data-testid="presentation-spec-financial-positive">
        <SignedFinancialText value={1280.55} />
      </div>
      <div data-testid="presentation-spec-financial-negative">
        <SignedFinancialText value={-420.25} />
      </div>
      <div data-testid="presentation-spec-financial-neutral">
        <SignedFinancialText value={0} />
      </div>
      <div data-testid="presentation-spec-financial-missing">
        <SignedFinancialText value={null} />
      </div>
    </div>
  )
}