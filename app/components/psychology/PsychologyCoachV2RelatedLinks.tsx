"use client"

import Link from "next/link"

export default function PsychologyCoachV2RelatedLinks() {
  return (
    <nav
      className="tt-psych-coach-v2-card"
      aria-label="Related psychology tools"
      data-testid="psychologyCoach.relatedLinks"
    >
      <h3 className="tt-psych-coach-v2-section-title">Related tools</h3>
      <div className="tt-psych-coach-v2-nav-row mt-3">
        <Link href="/psychology/analytics" className="tt-psych-coach-v2-nav-link">
          Psychology Analytics
        </Link>
        <Link href="/scorecard" className="tt-psych-coach-v2-nav-link">
          Scorecard &amp; Rules
        </Link>
        <Link href="/check-in-history" className="tt-psych-coach-v2-nav-link">
          Daily check-in
        </Link>
        <Link href="/settings#trading-analytics" className="tt-psych-coach-v2-nav-link">
          Trading rules
        </Link>
      </div>
    </nav>
  )
}