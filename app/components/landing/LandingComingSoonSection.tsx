"use client"

import {
  LANDING_REVEAL_FROM,
  LANDING_REVEAL_TO,
  LANDING_REVEAL_TRANSITION,
  useLandingReveal,
} from "@/lib/landingPageUi"
import { useEffect } from "react"

export const COMING_SOON_SECTION_ID = "coming-soon"

type ComingSoonStatus =
  | "Coming Soon"
  | "In Development"
  | "Planned"
  | "Always Improving"

type ComingSoonCard = {
  title: string
  description: string
  bullets: readonly string[]
  status: ComingSoonStatus
}

const COMING_SOON_CARDS: readonly ComingSoonCard[] = [
  {
    title: "ChatGPT Integration",
    description:
      "Connect your ChatGPT account to analyze trades, journal entries, and psychology patterns with your existing TradeTraxs data.",
    bullets: [
      "Secure account connection",
      "Deeper trade & performance analysis",
      "Follow-ups on journal and check-ins",
    ],
    status: "Planned",
  },
  {
    title: "More Broker Platforms",
    description: "Tradovate and Rithmic connections are available today in Settings.",
    bullets: ["NinjaTrader", "Additional prop firm imports", "Expanded auto-sync"],
    status: "Coming Soon",
  },
  {
    title: "Economic Calendar",
    description: "Stay ahead of market-moving events.",
    bullets: ["High-impact news", "Event filtering", "Built directly into TradeTraxs"],
    status: "Planned",
  },
  {
    title: "Android App",
    description: "Native Android is next. iOS is available today on the App Store.",
    bullets: ["Android", "Push notifications", "Parity with core iOS flows"],
    status: "In Development",
  },
  {
    title: "More Integrations",
    description: "TradeTraxs is expanding.",
    bullets: [
      "Additional prop firms",
      "More brokers",
      "Additional import options",
    ],
    status: "Always Improving",
  },
]

function statusBadgeClass(status: ComingSoonStatus): string {
  switch (status) {
    case "In Development":
      return "tt-mkt-badge tt-mkt-badge--info"
    case "Planned":
      return "tt-mkt-badge tt-mkt-badge--muted"
    case "Always Improving":
      return "tt-mkt-badge tt-mkt-badge--accent"
    case "Coming Soon":
    default:
      return "tt-mkt-badge tt-mkt-badge--warm"
  }
}

function scrollToComingSoonSection(behavior: ScrollBehavior = "smooth") {
  const el = document.getElementById(COMING_SOON_SECTION_ID)
  if (!el) return false
  el.scrollIntoView({ behavior, block: "start" })
  return true
}

export function navigateToComingSoonSection() {
  if (typeof window === "undefined") return
  if (window.location.pathname === "/") {
    scrollToComingSoonSection("smooth")
    window.history.replaceState(null, "", `#${COMING_SOON_SECTION_ID}`)
    return
  }
  window.location.assign(`/#${COMING_SOON_SECTION_ID}`)
}

export default function LandingComingSoonSection() {
  const { ref, visible } = useLandingReveal()

  useEffect(() => {
    if (typeof window === "undefined") return
    if (window.location.hash !== `#${COMING_SOON_SECTION_ID}`) return

    const preferReduced =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const behavior: ScrollBehavior = preferReduced ? "auto" : "smooth"

    const timer = window.setTimeout(() => {
      scrollToComingSoonSection(behavior)
    }, 80)

    return () => window.clearTimeout(timer)
  }, [])

  return (
    <section
      ref={ref}
      id={COMING_SOON_SECTION_ID}
      className={`tt-section tt-section--roadmap scroll-mt-20 ${LANDING_REVEAL_TRANSITION} transition-all duration-500 ${
        visible ? LANDING_REVEAL_TO : LANDING_REVEAL_FROM
      }`}
      aria-labelledby="coming-soon-heading"
    >
      <div className="tt-section-inner">
        <div className="tt-section-head tt-section-head--center tt-section-head--roadmap">
          <h2 id="coming-soon-heading" className="tt-section-title">
            Our roadmap
          </h2>
          <p className="tt-section-lede tt-section-lede--center">
            Core platform pieces — journal, analytics, community, iOS, and TraxPro tools — are live
            above. Here&apos;s what we&apos;re building next.
          </p>
        </div>

        <ul className="tt-roadmap-grid">
          {COMING_SOON_CARDS.map((card) => (
            <li key={card.title} className="tt-mkt-card tt-roadmap-card">
              <div className="tt-roadmap-card-head">
                <h3 className="tt-roadmap-card-title">{card.title}</h3>
                <span className={statusBadgeClass(card.status)}>{card.status}</span>
              </div>
              <p className="tt-roadmap-card-desc">{card.description}</p>
              <ul className="tt-roadmap-bullets">
                {card.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <p className="tt-roadmap-foot">
          TradeTraxs evolves from feedback from real traders — voice in Trade Rooms and live
          broadcast tools already ship today; we&apos;re hardening streaming reliability before we
          market OBS-style workflows broadly.
        </p>
      </div>
    </section>
  )
}