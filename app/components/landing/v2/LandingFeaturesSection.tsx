"use client"

import Image from "next/image"
import type { RefObject } from "react"
import LandingExploreLink from "./LandingExploreLink"
import MarketingFeedPreviewScope from "@/app/components/landing/v2/MarketingFeedPreviewScope"
import {
  LANDING_REVEAL_FROM,
  LANDING_REVEAL_TO,
  LANDING_REVEAL_TRANSITION,
  useLandingReveal,
} from "@/lib/landingPageUi"
import type { MarketingAppDestinationId } from "@/lib/marketingAppExplore"
import {
  CompactFeedPost,
  CompactLeaderboard,
  CompactPropFirm,
  CompactTradeRoomPeek,
  InsightsDualShowcase,
} from "./product/LandingCompactPreviews"

const PLATFORM_FEATURES: {
  title: string
  detail: string
  explore: MarketingAppDestinationId
  image?: string
  alt?: string
  preview?: "propfirm" | "feed" | "rooms" | "leaderboard"
}[] = [
  {
    title: "Prop Firm Mode",
    detail: "Rules & funded progress",
    explore: "propfirm",
    preview: "propfirm",
  },
  {
    title: "Trade Rooms",
    detail: "Groups for markets",
    explore: "rooms",
    preview: "rooms",
  },
  {
    title: "Social Feed",
    detail: "Trades, clips & posts",
    explore: "feed",
    preview: "feed",
  },
  {
    title: "Profiles",
    detail: "Your public progress",
    explore: "profiles",
    image: "/images/Trader_Profiles_Showcase.png",
    alt: "TradeTraxs trader profile with stats, payouts, and achievements",
  },
  {
    title: "Leaderboards",
    detail: "Community rankings",
    explore: "leaderboard",
    preview: "leaderboard",
  },
  {
    title: "Achievements",
    detail: "Milestones that stick",
    explore: "achievements",
    image: "/images/Achievements_Showcase.png",
    alt: "TradeTraxs profile achievements including milestones and prop firm payouts",
  },
]

function FeaturePreview({
  preview,
  image,
  alt,
  title,
}: {
  preview?: (typeof PLATFORM_FEATURES)[number]["preview"]
  image?: string
  alt?: string
  title: string
}) {
  if (preview === "propfirm") {
    return (
      <div className="tt-feature-mosaic-preview">
        <CompactPropFirm variant="clean" />
      </div>
    )
  }
  if (preview === "feed") {
    return (
      <div className="tt-feature-mosaic-preview">
        <MarketingFeedPreviewScope applyAppearance={false}>
          <CompactFeedPost bare />
        </MarketingFeedPreviewScope>
      </div>
    )
  }
  if (preview === "rooms") {
    return (
      <div className="tt-feature-mosaic-preview">
        <CompactTradeRoomPeek bare />
      </div>
    )
  }
  if (preview === "leaderboard") {
    return (
      <div className="tt-feature-mosaic-preview tt-feature-mosaic-preview--leaderboard">
        <CompactLeaderboard variant="clean" />
      </div>
    )
  }
  if (image && alt) {
    return (
      <div className="tt-feature-mosaic-preview tt-feature-mosaic-preview--image">
        <Image src={image} alt={alt} width={640} height={400} className="tt-feature-mosaic-img" sizes="(max-width: 768px) 100vw, 420px" quality={86} />
      </div>
    )
  }
  return null
}

export default function LandingFeaturesSection() {
  const { ref, visible } = useLandingReveal()

  return (
    <section
      id="features"
      className="tt-section tt-section--features scroll-mt-24"
      aria-labelledby="features-heading"
    >
      <div
        ref={ref as RefObject<HTMLDivElement>}
        className="tt-section-inner"
      >
        <p id="features-heading" className="tt-section-eyebrow">
          Inside the platform
        </p>

        <div
          className={`tt-features-insights-block ${LANDING_REVEAL_TRANSITION} transition-all duration-500 ${visible ? LANDING_REVEAL_TO : LANDING_REVEAL_FROM}`}
        >
          <div className="tt-section-head tt-section-head--split">
            <h2 className="tt-section-title">
              Understand the numbers — and what&apos;s behind them.
            </h2>
            <p className="tt-section-lede">
              Performance analytics, psychology check-ins, and scorecard rules all read from the
              same journaled trades. TraxPro adds deeper review; Free includes the essentials.
            </p>
          </div>
          <InsightsDualShowcase />
        </div>

        <div
          className={`tt-features-platform-block ${LANDING_REVEAL_TRANSITION} transition-all duration-500 delay-75 ${visible ? LANDING_REVEAL_TO : LANDING_REVEAL_FROM}`}
        >
          <div className="tt-section-head tt-section-head--split tt-section-head--platform">
            <h3 className="tt-section-title tt-section-title--sm">
              Everything else connects to your journal.
            </h3>
            <p className="tt-section-lede">
              Prop firm tracking, social feed, rooms, profiles, and leaderboards — built for traders,
              not generic social noise.
            </p>
          </div>

          <ul className="tt-feature-mosaic">
            {PLATFORM_FEATURES.map((feature, index) => (
              <li
                key={feature.title}
                className={`tt-feature-mosaic-item${index === 0 || index === 2 ? " tt-feature-mosaic-item--wide" : ""}`}
              >
                <div className="tt-feature-mosaic-copy">
                  <h4>{feature.title}</h4>
                  <p>{feature.detail}</p>
                  <LandingExploreLink destination={feature.explore} className="tt-explore-link--tile" />
                </div>
                <FeaturePreview
                  preview={feature.preview}
                  image={feature.image}
                  alt={feature.alt}
                  title={feature.title}
                />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}