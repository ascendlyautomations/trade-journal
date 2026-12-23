"use client"

import Link from "next/link"
import { DollarSign, LayoutDashboard, Link2, Percent, Wallet } from "lucide-react"
import { COMMISSION_RATE } from "@/lib/affiliateEarnings"
import {
  AUTH_UTILITY_LINK_CLASS,
  AUTH_UTILITY_MUTED_TEXT_CLASS,
} from "@/lib/authenticatedUtilityPageShell"

const DEFAULT_MINIMUM_PAYOUT = 100

type Props = {
  showApplyButton: boolean
  applyButtonLabel: string
  applyButtonClassName: string
  onApply: () => void
}

export default function AffiliateDashboardProgramLanding({
  showApplyButton,
  applyButtonLabel,
  applyButtonClassName,
  onApply,
}: Props) {
  const commissionPercent = Math.round(COMMISSION_RATE * 100)

  return (
    <section
      className="tt-affiliate-v2-program-card"
      data-testid="affiliate.dashboard.programLanding"
    >
      <h2 className="text-lg font-semibold text-[color:var(--tt-text)] md:text-xl">
        TradeTraxs Affiliate Program
      </h2>
      <p className="tt-affiliate-v2-program-intro">
        Earn when traders you refer subscribe to TraxPro on the web (Stripe).
      </p>

      <div className="tt-affiliate-v2-metric-grid">
        <span className="sr-only">Commission and payout terms</span>
        <div className="tt-affiliate-v2-metric-tile">
          <div className="flex items-start gap-2">
            <Percent
              className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
              strokeWidth={2}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="tt-affiliate-v2-metric-value">{commissionPercent}%</p>
              <p className="tt-affiliate-v2-metric-label">Recurring commission</p>
              <p className="tt-affiliate-v2-metric-hint">On qualifying web subscriptions.</p>
            </div>
          </div>
        </div>
        <div className="tt-affiliate-v2-metric-tile">
          <div className="flex items-start gap-2">
            <Wallet
              className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--tt-accent)]"
              strokeWidth={2}
              aria-hidden
            />
            <div className="min-w-0">
              <p className="tt-affiliate-v2-metric-value">${DEFAULT_MINIMUM_PAYOUT}</p>
              <p className="tt-affiliate-v2-metric-label">Minimum payout</p>
              <p className="tt-affiliate-v2-metric-hint">Receive payouts through Stripe.</p>
            </div>
          </div>
        </div>
      </div>

      <ul className="tt-affiliate-v2-benefits">
        <li className="tt-affiliate-v2-benefit-row">
          <DollarSign className="tt-affiliate-v2-benefit-icon h-4 w-4" strokeWidth={2} aria-hidden />
          <span>Earn on qualified TraxPro subscriptions from your referrals</span>
        </li>
        <li className="tt-affiliate-v2-benefit-row">
          <Link2 className="tt-affiliate-v2-benefit-icon h-4 w-4" strokeWidth={2} aria-hidden />
          <span>Personal referral link and code after approval</span>
        </li>
        <li className="tt-affiliate-v2-benefit-row">
          <LayoutDashboard className="tt-affiliate-v2-benefit-icon h-4 w-4" strokeWidth={2} aria-hidden />
          <span>Dashboard to track referrals and request payouts</span>
        </li>
      </ul>

      <p className="tt-affiliate-v2-disclosure">
        Apple App Store redemptions are tracked separately and do not currently generate
        commissions.
      </p>

      <div className="tt-affiliate-v2-program-footer">
        <div className={`tt-affiliate-v2-program-links ${AUTH_UTILITY_MUTED_TEXT_CLASS}`}>
          <Link href="/affiliate" className={AUTH_UTILITY_LINK_CLASS}>
            Program overview
          </Link>
          <span aria-hidden className="text-[color:var(--tt-text-muted)]">
            ·
          </span>
          <Link href="/affiliate-terms" className={AUTH_UTILITY_LINK_CLASS}>
            Affiliate Terms
          </Link>
        </div>
        {showApplyButton ? (
          <button type="button" onClick={onApply} className={applyButtonClassName}>
            {applyButtonLabel}
          </button>
        ) : null}
      </div>
    </section>
  )
}